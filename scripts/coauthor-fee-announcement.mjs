// One-off, batched announcement to co-authors about the Certificate of
// Presentation and the one-time co-author fee.
//
// SAFE BY DEFAULT: with no flags this only PRINTS who would be emailed and
// writes nothing and sends nothing.
//
//   npm run ... or:  node --env-file=.env.local scripts/coauthor-fee-announcement.mjs [flags]
//
//   (no flags)          dry run: counts, skip reasons, first recipients
//   --list <file.csv>   write the full recipient list to a CSV (still sends nothing)
//   --test-to <email>   send ONE sample email to that address (never logged,
//                       never counts as "announced")
//   --send              really send, to at most --limit people (default 50)
//   --limit <n>         batch size for --send (hard max 100 per run)
//
// Targeting mirrors the daily reminder cron (app/api/cron/reminders/route.ts)
// so the two never disagree about who still owes the fee: accepted + fee-
// verified abstracts of the active conference; skips corresponding authors,
// anyone with a verified conference registration (name-matched), anyone who
// already has a fee row, shared-email groups of different people, and anyone
// already announced to or reminded. Each real send is recorded in audit_logs
// (action = "coauthor_fee_announcement_sent"), so re-running only ever picks
// up people not yet emailed. A failed send is NOT recorded, so it is retried
// on the next run.
import { createClient } from "@supabase/supabase-js"
import nodemailer from "nodemailer"
import { writeFileSync } from "node:fs"

const ANNOUNCE_ACTION = "coauthor_fee_announcement_sent"
const HARD_MAX = 100
const DELAY_MS = 4000
const TEST_RECIPIENT_PATTERN = /smoke|@example\.com$|test-fixture/i

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const value = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

const SEND = flag("--send")
const TEST_TO = value("--test-to")
const LIST_FILE = value("--list")
const LIMIT = Math.min(Math.max(Number(value("--limit") ?? 50) || 50, 1), HARD_MAX)

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

function escapeHtml(v) {
  return String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}
function toPlain(title) {
  if (typeof title === "string") return title
  if (title && typeof title === "object" && "text" in title) return String(title.text)
  return String(title ?? "")
}
const HONORIFICS = new Set(["dr", "prof", "professor", "mr", "mrs", "ms", "miss", "phd", "md", "engr", "barr"])
const nameWords = (n) => new Set(n.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w && !HONORIFICS.has(w)))
function namesLikelyMatch(a, b) {
  const A = nameWords(a)
  const B = nameWords(b)
  if (A.size === 0 || B.size === 0) return false
  const [s, l] = A.size <= B.size ? [A, B] : [B, A]
  return [...s].every((w) => l.has(w))
}

function buildEmail(candidate) {
  const first = candidate.fullName.trim().split(/\s+/)[0] || candidate.fullName
  const list = candidate.abstracts
    .map((a) => `<li><strong>${escapeHtml(a.referenceNumber)}</strong>: ${escapeHtml(a.title)}</li>`)
    .join("")
  const plural = candidate.abstracts.length > 1
  const html = `
<p>Dear ${escapeHtml(first)},</p>
<p>Thank you for being part of ASM Nigeria 2026. You are listed as a co-author on ${plural ? "these accepted abstracts" : "this accepted abstract"}, and you can now get your own Certificate of Presentation:</p>
<ul>${list}</ul>
<p><strong>Who pays</strong></p>
<ul>
<li>The corresponding author already paid the abstract fee, so there is nothing more to pay.</li>
<li>If you registered for the conference and your registration was verified, you pay nothing.</li>
<li>Every other co-author pays a one-time fee of NGN 5,000. It covers every abstract you are listed on.</li>
</ul>
<p><strong>How to get your certificate</strong></p>
<ol>
<li>Go to <a href="https://www.asmnigeriaconference.com.ng/certificate?type=presentation">asmnigeriaconference.com.ng/certificate</a> and open the Presentation tab.</li>
<li>Enter the abstract reference number and this email address.</li>
<li>If a fee applies, the page shows our account details. Pay by transfer and upload your receipt (PDF, JPG or PNG, up to 1MB).</li>
<li>Once we verify it, return to the same page and your certificate will download.</li>
</ol>
<p>If you are listed under the wrong email, or you already registered and paid but are still asked for the fee, write to us on the Admin WhatsApp (+234 803 939 1333) or by email at <a href="mailto:asmnigeriaonehealth@gmail.com">asmnigeriaonehealth@gmail.com</a>, and we will sort it out.</p>
<p>Warm regards,<br>ASM Nigeria 2026 Secretariat</p>`
  return { subject: "Your Certificate of Presentation as a co-author", html }
}

async function findCandidates() {
  const { data: conference } = await admin.from("conferences").select("id").eq("is_active", true).maybeSingle()
  if (!conference) throw new Error("No active conference")

  const { data: decisions } = await admin
    .from("decisions")
    .select("submission_id, decision")
    .eq("is_final", true)
    .in("decision", ["accepted", "accepted_oral", "accepted_poster"])
  const acceptedIds = new Set((decisions ?? []).map((d) => d.submission_id))

  const { data: submissions } = await admin
    .from("submissions")
    .select("id, reference_number, title, submission_authors(email, first_name, last_name, is_corresponding)")
    .eq("conference_id", conference.id)
    .eq("payment_status", "verified")

  const { data: registrations } = await admin
    .from("conference_registrations")
    .select("email, full_name")
    .eq("conference_id", conference.id)
    .eq("payment_status", "verified")
  const { data: fees } = await admin
    .from("coauthor_certificate_fees")
    .select("email, full_name")
    .eq("conference_id", conference.id)
  const { data: logs } = await admin
    .from("audit_logs")
    .select("action, metadata")
    .in("action", [ANNOUNCE_ACTION, "coauthor_fee_reminder_sent"])
  const alreadyContacted = new Set(
    (logs ?? []).map((r) => String(r.metadata?.email ?? "").trim().toLowerCase()).filter(Boolean)
  )

  const skipped = { corresponding: 0, sharedEmail: 0, registered: 0, hasFeeRow: 0, alreadyContacted: 0, testAddress: 0 }
  const byEmail = new Map()

  for (const s of submissions ?? []) {
    if (!acceptedIds.has(s.id) || !s.reference_number) continue
    const groups = new Map()
    for (const a of s.submission_authors) {
      const key = a.email.trim().toLowerCase()
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(a)
    }
    for (const [email, authors] of groups) {
      const uniqueNames = new Set(authors.map((a) => `${a.first_name} ${a.last_name}`.trim().toLowerCase()))
      if (uniqueNames.size > 1) { skipped.sharedEmail++; continue }
      const author = authors[0]
      if (author.is_corresponding) { skipped.corresponding++; continue }
      if (TEST_RECIPIENT_PATTERN.test(email)) { skipped.testAddress++; continue }
      if (alreadyContacted.has(email)) { skipped.alreadyContacted++; continue }
      const fullName = `${author.first_name} ${author.last_name}`.trim().replace(/\s+/g, " ")
      if ((registrations ?? []).some((r) => r.email.trim().toLowerCase() === email && namesLikelyMatch(r.full_name, fullName))) {
        skipped.registered++; continue
      }
      if ((fees ?? []).some((f) => f.email.trim().toLowerCase() === email && namesLikelyMatch(f.full_name, fullName))) {
        skipped.hasFeeRow++; continue
      }
      if (!byEmail.has(email)) byEmail.set(email, { email, fullName, abstracts: [] })
      byEmail.get(email).abstracts.push({ referenceNumber: s.reference_number, title: toPlain(s.title) })
    }
  }
  return { candidates: [...byEmail.values()].sort((a, b) => a.email.localeCompare(b.email)), skipped }
}

function makeTransport() {
  if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
    throw new Error("EMAIL_HOST / EMAIL_USER / EMAIL_PASSWORD missing from .env.local")
  }
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT) || 587,
    secure: Number(process.env.EMAIL_PORT) === 465,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASSWORD },
  })
}
const FROM = process.env.EMAIL_FROM || process.env.EMAIL_USER
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const { candidates, skipped } = await findCandidates()
console.log(`Would be emailed (not yet announced): ${candidates.length}`)
console.log("Skipped:", skipped)

if (LIST_FILE) {
  const rows = ["email,full_name,abstracts", ...candidates.map((c) => `"${c.email}","${c.fullName.replaceAll('"', '""')}","${c.abstracts.map((a) => a.referenceNumber).join(" ")}"`)]
  writeFileSync(LIST_FILE, rows.join("\n"))
  console.log(`Recipient list written to ${LIST_FILE}`)
}

if (TEST_TO) {
  const sample = candidates[0] ?? { email: TEST_TO, fullName: "Sample Author", abstracts: [{ referenceNumber: "ASM-ABJ-2026-AMR-000", title: "Sample abstract title" }] }
  const { subject, html } = buildEmail(sample)
  await makeTransport().sendMail({ from: FROM, to: TEST_TO, subject: `[SAMPLE] ${subject}`, html })
  console.log(`Sample sent to ${TEST_TO} (not logged, nobody marked as announced).`)
} else if (SEND) {
  const transport = makeTransport()
  const batch = candidates.slice(0, LIMIT)
  console.log(`Sending to ${batch.length} people (limit ${LIMIT}), ${DELAY_MS / 1000}s apart...`)
  let sent = 0
  let failed = 0
  for (const c of batch) {
    const { subject, html } = buildEmail(c)
    try {
      await transport.sendMail({ from: FROM, to: c.email, subject, html })
      const { error } = await admin.from("audit_logs").insert({
        action: ANNOUNCE_ACTION,
        entity_type: "coauthor_fee_announcement",
        metadata: { email: c.email, fullName: c.fullName },
      })
      if (error) console.error(`  WARNING sent to ${c.email} but could not log it: ${error.message}`)
      sent++
    } catch (e) {
      failed++
      console.error(`  FAILED ${c.email}: ${e.message}`)
      // Gmail returns 4xx/5xx when a daily cap is hit; stop instead of hammering.
      if (/quota|limit|rate|421|450|452|550-5\.4\.5|too many/i.test(String(e.message))) {
        console.error("Looks like a sending limit. Stopping this run; re-run tomorrow.")
        break
      }
    }
    await sleep(DELAY_MS)
  }
  console.log(`Done. sent=${sent} failed=${failed} remaining=${candidates.length - sent}`)
} else {
  console.log("\nDry run only. Nothing was sent or written.")
  console.log("First 10:", candidates.slice(0, 10).map((c) => `${c.email} (${c.abstracts.length})`).join(", "))
}
