"use server"

import { headers } from "next/headers"
import { after } from "next/server"

import { getActiveConference } from "@/lib/conference"
import { sendMail } from "@/lib/email"
import { escapeHtml } from "@/lib/html"
import { currentRegistrationPeriod, feeFor, WORKSHOP_FEE, type ParticipantCategory } from "@/lib/registration-fees"
import { registrationConfirmationHtml } from "@/lib/registration-email"
import { createAdminClient } from "@/lib/supabase/admin"
import { registrationSchema } from "@/lib/validations/registration"

export type RegistrationActionResult = { error: string } | { success: true; referenceNumber: string }

const DOCUMENT_TYPES = ["pdf", "jpg", "jpeg", "png"]
const PHOTO_TYPES = ["jpg", "jpeg", "png"]
// Must match the registration-receipts Storage bucket's file_size_limit
// (currently 1MB) -- raising this without also raising the bucket limit
// just trades "rejected before upload with a clear message" for "rejected
// during upload with a generic one," which is worse.
const MAX_FILE_MB = 1
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024
const IP_WINDOW_MS = 60 * 60 * 1000 // 1 hour
const IP_MAX_REGISTRATIONS = 5

async function getClientIp(): Promise<string | null> {
  const headerList = await headers()
  const forwardedFor = headerList.get("x-forwarded-for")
  if (forwardedFor) return forwardedFor.split(",")[0]?.trim() || null
  return headerList.get("x-real-ip")
}

function validateFile(
  file: FormDataEntryValue | null,
  { required, allowedTypes, label }: { required: boolean; allowedTypes: string[]; label: string }
): { error: string } | { file: File | null } {
  if (!(file instanceof File) || file.size === 0) {
    if (required) return { error: `Please upload your ${label}.` }
    return { file: null }
  }
  const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
  if (!allowedTypes.includes(extension)) {
    return { error: `${label[0].toUpperCase()}${label.slice(1)} must be ${allowedTypes.join(", ").toUpperCase()}.` }
  }
  if (file.size > MAX_FILE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1)
    return {
      error: `Your ${label} is ${sizeMb}MB, which is over the ${MAX_FILE_MB}MB limit. Most phone photo/gallery apps can compress or resize an image before sharing -- try that, or take a lower-resolution screenshot instead.`,
    }
  }
  return { file }
}

export async function submitRegistrationAction(formData: FormData): Promise<RegistrationActionResult> {
  const parsed = registrationSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    institution: formData.get("institution"),
    participantCategory: formData.get("participantCategory"),
    attendanceMode: formData.get("attendanceMode"),
    includeWorkshop: formData.get("includeWorkshop") === "true",
    subcommittee: formData.get("subcommittee") || undefined,
    hpTrap: formData.get("hpTrap"),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check the form and try again." }
  }

  // Honeypot tripped -- no DB/storage work. This used to pretend success
  // ("REG-0000"), but a real registrant whose browser autofilled the hidden
  // field was told they were registered when nothing had been saved, and
  // never got an email. An honest error costs a bot nothing and lets a real
  // person reach the Admin instead of waiting on a registration that does
  // not exist.
  if (parsed.data.hpTrap) {
    console.warn("[submitRegistrationAction] honeypot field was filled; submission not saved")
    return {
      error: `We could not save your registration. Please refresh the page and try again, or contact the Admin at asmnigeriaonehealth@gmail.com so we can register you.`,
    }
  }

  // Committee members register for free (no payment, so no receipt to
  // upload) -- this category isn't offered in the public dropdown, only
  // via a link shared directly with committee members, and every
  // registration still goes through the same manual admin verification.
  //
  // The category name alone is never enough to grant this: the client is
  // untrusted (someone could POST participantCategory=Committee Member
  // directly, skipping the UI entirely), so this independently re-checks
  // the secret token against COMMITTEE_REGISTRATION_TOKEN server-side --
  // the same thing app/register-conference/page.tsx already checked to
  // decide whether to show the category at all, re-verified here because
  // that page-level check only ever controlled what the UI displayed.
  const isCommitteeMember = parsed.data.participantCategory === "Committee Member"
  if (isCommitteeMember) {
    const expectedToken = process.env.COMMITTEE_REGISTRATION_TOKEN
    const submittedToken = formData.get("committeeToken")
    if (!expectedToken || submittedToken !== expectedToken) {
      return { error: "That registration link is invalid or has expired. Please use the link shared with you directly, or contact the Admin." }
    }
    if (!parsed.data.subcommittee) {
      return { error: "Select at least one subcommittee." }
    }
  }

  // Volunteers register for free, same reasoning as Committee Member above --
  // never offered in the public dropdown, only via the private
  // /register-volunteer link, independently re-verified here against
  // VOLUNTEER_REGISTRATION_TOKEN rather than trusted from the client.
  const isVolunteer = parsed.data.participantCategory === "Volunteer"
  if (isVolunteer) {
    const expectedToken = process.env.VOLUNTEER_REGISTRATION_TOKEN
    const submittedToken = formData.get("volunteerToken")
    if (!expectedToken || submittedToken !== expectedToken) {
      return { error: "That registration link is invalid or has expired. Please use the link shared with you directly, or contact the Admin." }
    }
  }

  const isFreeNoReceipt = isCommitteeMember || isVolunteer

  const receiptCheck = validateFile(formData.get("receipt"), {
    required: !isFreeNoReceipt,
    allowedTypes: DOCUMENT_TYPES,
    label: "payment receipt or screenshot",
  })
  if ("error" in receiptCheck) return receiptCheck
  const receiptFile = receiptCheck.file

  const photoCheck = validateFile(formData.get("photo"), {
    required: true,
    allowedTypes: PHOTO_TYPES,
    label: "passport photograph",
  })
  if ("error" in photoCheck) return photoCheck
  const photoFile = photoCheck.file!

  const certificateCheck = validateFile(formData.get("certificate"), {
    required: false,
    allowedTypes: DOCUMENT_TYPES,
    label: "ASM membership certificate",
  })
  if ("error" in certificateCheck) return certificateCheck
  const certificateFile = certificateCheck.file

  const admin = createAdminClient()
  const ip = await getClientIp()

  if (ip) {
    const { count } = await admin
      .from("conference_registrations")
      .select("id", { count: "exact", head: true })
      .eq("ip_address", ip)
      .gte("created_at", new Date(Date.now() - IP_WINDOW_MS).toISOString())
    if ((count ?? 0) >= IP_MAX_REGISTRATIONS) {
      return { error: "Too many registrations submitted from this connection recently. Please wait a while and try again, or contact the Admin directly." }
    }
  }

  const conference = await getActiveConference()
  if (!conference) {
    return { error: "Registration is not open right now. Please try again later." }
  }

  // A rejected registration needs a fresh submission to fix whatever was
  // wrong with the receipt, so only pending/verified rows count as "already
  // registered" -- otherwise someone whose payment was rejected would be
  // permanently locked out of retrying. Matched case-insensitively (fetch +
  // compare, rather than ilike, since ilike treats "_" -- a valid email
  // character -- as a wildcard) to line up with the DB-level unique index
  // below, which is keyed on lower(email).
  async function findActiveRegistration(email: string) {
    const target = email.toLowerCase()
    const { data: rows } = await admin
      .from("conference_registrations")
      .select("email, reference_number")
      .eq("conference_id", conference!.id)
      .in("payment_status", ["pending", "verified"])
    return rows?.find((r) => r.email.toLowerCase() === target) ?? null
  }

  const existing = await findActiveRegistration(parsed.data.email)
  if (existing) {
    return {
      error: `This email is already registered (reference: ${existing.reference_number}). If you need to make changes or believe this is a mistake, contact the Admin at ${conference.secretariat_email ?? "the conference email"}.`,
    }
  }

  const period = currentRegistrationPeriod()
  const category = parsed.data.participantCategory as ParticipantCategory
  const fee = feeFor(category, period)
  const isWorkshopOnly = category === "Workshop Only"
  // Built explicitly here (rather than reusing `fee` alone) so it still
  // contains the word "workshop" -- every workshop filter (the certificate
  // route, the WhatsApp/email broadcast scripts) matches on that substring,
  // not on participant_category, since the add-on path below never sets
  // participant_category to anything workshop-specific.
  const amountExpected = isWorkshopOnly
    ? `${WORKSHOP_FEE[period]} (pre & post-conference workshop)`
    : parsed.data.includeWorkshop
      ? `${fee} + ${WORKSHOP_FEE[period]} (pre & post-conference workshop)`
      : fee
  const currency = fee.trim().startsWith("$") ? "USD" : "NGN"

  const uploadedPaths: string[] = []
  async function uploadOne(file: File, kind: string) {
    // Phone galleries produce names like "Screenshot (2) é.png"; storage keys
    // reject some of those characters, which surfaced to the registrant as a
    // generic upload failure. The original name isn't needed -- the row keeps
    // only the storage path.
    const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80) || "file"
    const path = `${conference!.id}/${kind}/${Date.now()}-${safeName}`
    const { error } = await admin.storage
      .from("registration-receipts")
      .upload(path, await file.arrayBuffer(), { contentType: file.type || undefined })
    if (error) return null
    uploadedPaths.push(path)
    return path
  }

  // Independent uploads, so run them together instead of one after another --
  // on a slow connection to storage this was the bulk of the wait people saw
  // after pressing Submit. (uploadedPaths is still collected for cleanup if
  // any one of them fails.)
  const [receiptPath, photoPath, certificatePath] = await Promise.all([
    receiptFile ? uploadOne(receiptFile, "receipts") : Promise.resolve(null),
    uploadOne(photoFile, "photos"),
    certificateFile ? uploadOne(certificateFile, "certificates") : Promise.resolve(null),
  ])

  if ((receiptFile && !receiptPath) || !photoPath || (certificateFile && !certificatePath)) {
    if (uploadedPaths.length > 0) {
      await admin.storage.from("registration-receipts").remove(uploadedPaths)
    }
    return { error: "Could not upload your files. Please try again." }
  }

  const { data: referenceNumber, error: refError } = await admin.rpc("generate_registration_reference", {
    p_conference_id: conference.id,
  })
  if (refError || !referenceNumber) {
    await admin.storage.from("registration-receipts").remove(uploadedPaths)
    return { error: "Could not complete registration. Please try again." }
  }

  const { data: insertedRegistration, error: insertError } = await admin
    .from("conference_registrations")
    .insert({
      conference_id: conference.id,
      reference_number: referenceNumber,
      full_name: parsed.data.fullName,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      institution: parsed.data.institution || null,
      participant_category: category,
      attendance_mode: parsed.data.attendanceMode,
      registration_period: period,
      amount_expected: amountExpected,
      payment_currency: currency,
      payment_receipt_path: receiptPath,
      passport_photo_path: photoPath,
      asm_certificate_path: certificatePath,
      subcommittee: isCommitteeMember ? parsed.data.subcommittee ?? null : null,
      ip_address: ip,
    })
    .select("id")
    .single()

  if (insertError) {
    await admin.storage.from("registration-receipts").remove(uploadedPaths)
    // The pre-check above is a courtesy for the common case; this unique
    // constraint is what actually prevents two near-simultaneous
    // submissions for the same email from both landing.
    if (insertError.code === "23505") {
      const dupe = await findActiveRegistration(parsed.data.email)
      return {
        error: dupe
          ? `This email is already registered (reference: ${dupe.reference_number}). If you need to make changes or believe this is a mistake, contact the Admin at ${conference.secretariat_email ?? "the conference email"}.`
          : "This email is already registered. Please try again in a moment, or contact the Admin if this persists.",
      }
    }
    return { error: "Could not complete registration. Please try again." }
  }

  after(async () => {
    if (conference.secretariat_email) {
      try {
        await sendMail({
          to: conference.secretariat_email,
          subject: `New conference registration — ${referenceNumber}`,
          html: `
            <p><strong>Reference:</strong> ${escapeHtml(referenceNumber)}</p>
            <p><strong>Name:</strong> ${escapeHtml(parsed.data.fullName)}</p>
            <p><strong>Email:</strong> ${escapeHtml(parsed.data.email)}</p>
            <p><strong>Category:</strong> ${escapeHtml(category)} (${period})</p>
            <p><strong>Amount expected:</strong> ${escapeHtml(amountExpected)}</p>
            <p>Review and verify the receipt (and certificate, if a member rate was claimed) from the admin registrations page.</p>
          `,
        })
      } catch {
        // registration row + files are already durable; admin can still find it
      }
    }
    // Unlike every other email in the app, this one had no record of
    // whether it actually sent -- a bare try/catch with the failure
    // silently swallowed, so a real delivery failure was completely
    // invisible to admins and there was no way to retry it. Recorded on the
    // registration row itself (see migration 0034) rather than the shared
    // `notifications` table, since that table's recipient_id has a hard
    // NOT NULL FK to user_profiles and registrants never get an account.
    try {
      await sendMail({
        to: parsed.data.email,
        subject: `Registration received — ${referenceNumber}`,
        html: registrationConfirmationHtml({
          fullName: parsed.data.fullName,
          referenceNumber,
          category,
          amountExpected,
        }),
      })
      if (insertedRegistration) {
        await admin
          .from("conference_registrations")
          .update({ confirmation_email_status: "sent", confirmation_email_sent_at: new Date().toISOString(), confirmation_email_error: null })
          .eq("id", insertedRegistration.id)
      }
    } catch (error) {
      if (insertedRegistration) {
        await admin
          .from("conference_registrations")
          .update({
            confirmation_email_status: "failed",
            confirmation_email_error: error instanceof Error ? error.message : "Unknown error",
          })
          .eq("id", insertedRegistration.id)
      }
    }
  })

  return { success: true, referenceNumber }
}
