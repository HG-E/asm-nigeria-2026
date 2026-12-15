import Link from "next/link"

import { BarList, NpsBreakdown, RatingComparisonChart } from "@/components/admin/feedback-charts"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard, StatGrid } from "@/components/dashboard/stat-card"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { requireRole } from "@/lib/auth"
import { createClient } from "@/lib/supabase/server"

function average(nums: number[]) {
  if (nums.length === 0) return 0
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

function tally(values: string[]) {
  const counts: Record<string, number> = {}
  for (const v of values) counts[v] = (counts[v] ?? 0) + 1
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }))
}

// A lightweight keyword scan over the open-text answers, not real NLP --
// honest about its limits, but enough to turn "read 40 free-text answers
// yourself" into "here's what people are actually talking about," which is
// the whole point of a decision aid: point at where to look, not replace
// reading the responses entirely.
const THEMES: { label: string; keywords: string[] }[] = [
  { label: "Venue / facilities", keywords: ["venue", "hall", "seat", "air condition", "ac ", "space", "room"] },
  { label: "Wi-Fi / internet / virtual platform", keywords: ["wifi", "wi-fi", "internet", "network", "connection", "virtual", "online", "stream", "zoom"] },
  { label: "Schedule / time management", keywords: ["time", "schedule", "late", "delay", "punctual", "timing", "rush"] },
  { label: "Communication / updates", keywords: ["communicat", "notice", "inform", "email", "announce", "update"] },
  { label: "Catering / refreshments", keywords: ["food", "catering", "refreshment", "lunch", "snack", "meal", "drink"] },
  { label: "Registration process", keywords: ["registrat", "check-in", "check in", "queue", "badge"] },
  { label: "Sound / AV / microphone", keywords: ["sound", "mic", "audio", "av ", "projector", "speaker system"] },
  { label: "Networking opportunities", keywords: ["network", "connect", "meet other", "interact"] },
]

function scanThemes(texts: string[]) {
  const combined = texts.join(" \n ").toLowerCase()
  return THEMES.map((t) => ({
    label: t.label,
    value: t.keywords.reduce((count, kw) => count + (combined.split(kw).length - 1), 0),
  }))
    .filter((t) => t.value > 0)
    .sort((a, b) => b.value - a.value)
}

export default async function AdminFeedbackPage() {
  await requireRole("admin")
  const supabase = await createClient()

  const { data: conference } = await supabase.from("conferences").select("id").eq("is_active", true).maybeSingle()

  const { data: rows } = conference
    ? await supabase
        .from("conference_feedback")
        .select("*")
        .eq("conference_id", conference.id)
        .order("created_at", { ascending: false })
    : { data: [] }

  const responses = rows ?? []
  const total = responses.length

  // Standard NPS formula: % promoters (9-10) minus % detractors (0-6), on
  // a -100 to 100 scale -- the whole reason the recommend question was
  // fixed to a real 0-10 scale in the first place.
  const promoters = responses.filter((r) => r.recommend_score >= 9).length
  const detractors = responses.filter((r) => r.recommend_score <= 6).length
  const passives = total - promoters - detractors
  const nps = total > 0 ? Math.round(((promoters - detractors) / total) * 100) : 0

  const avgOverall = average(responses.map((r) => r.overall_rating))
  const avgQuality = average(responses.map((r) => r.scientific_quality_rating))
  const avgOrganisation = average(responses.map((r) => r.organisation_rating))

  const byCategory = tally(responses.map((r) => r.category))
  const byHeardAbout = tally(responses.map((r) => r.heard_about))
  const byMembershipIntent = tally(responses.map((r) => r.membership_intent))
  const byAspect = tally(responses.flatMap((r) => r.valuable_aspects))

  const openResponses = responses.filter((r) => r.did_well || r.improvement_suggestion)
  const improvementThemes = scanThemes(responses.map((r) => r.improvement_suggestion ?? ""))
  const didWellThemes = scanThemes(responses.map((r) => r.did_well ?? ""))

  const ratings = [
    { label: "Overall experience", value: avgOverall },
    { label: "Scientific quality", value: avgQuality },
    { label: "Organisation", value: avgOrganisation },
  ]
  const lowestRating = ratings.reduce((a, b) => (b.value < a.value ? b : a))

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader title="Conference Feedback" description="Responses from the post-conference participant feedback form." />
        {total > 0 && (
          <Link href="/admin/feedback/export" className={buttonVariants({ variant: "outline", size: "sm" })}>
            ⬇ Download CSV
          </Link>
        )}
      </div>

      <StatGrid>
        <StatCard label="Responses" value={total} accent="muted" />
        <StatCard label="Net Promoter Score" value={nps} hint={`${promoters} promoters, ${detractors} detractors`} accent="gold" />
        <StatCard label="Avg. overall experience" value={avgOverall.toFixed(1)} hint="out of 5" accent="blue" />
        <StatCard label="Avg. organisation rating" value={avgOrganisation.toFixed(1)} hint="out of 5" accent="blue" />
      </StatGrid>

      {total === 0 ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">No feedback submitted yet.</CardContent>
        </Card>
      ) : (
        <>
          {/* Decision aid: a computed, plain-language pointer at what to act
              on first, not just numbers to interpret yourself. */}
          <Card className="border-[#f5a800]/30 bg-[#fffaf0]">
            <CardHeader>
              <CardTitle className="text-base text-[#8a5a00]">What to prioritize next year</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-[#8a5a00]">
              <p>
                <strong>{lowestRating.label}</strong> is your lowest-rated area ({lowestRating.value.toFixed(1)} / 5).
              </p>
              {improvementThemes.length > 0 && (
                <p>
                  The most common theme in improvement suggestions is <strong>{improvementThemes[0].label}</strong>
                  {improvementThemes.length > 1 && (
                    <>
                      , followed by <strong>{improvementThemes[1].label}</strong>
                    </>
                  )}
                  .
                </p>
              )}
              {didWellThemes.length > 0 && (
                <p>
                  Most praised: <strong>{didWellThemes[0].label}</strong> -- worth keeping and building on.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Core ratings</CardTitle>
                <CardDescription>Side by side, so a weak spot is obvious rather than buried in a list.</CardDescription>
              </CardHeader>
              <CardContent>
                <RatingComparisonChart ratings={ratings} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Net Promoter Score breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <NpsBreakdown nps={nps} promoters={promoters} passives={passives} detractors={detractors} total={total} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Participant category</CardTitle>
              </CardHeader>
              <CardContent>
                <BarList data={byCategory} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">How people heard about the conference</CardTitle>
              </CardHeader>
              <CardContent>
                <BarList data={byHeardAbout} color="#b9790a" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Most valuable aspects</CardTitle>
              </CardHeader>
              <CardContent>
                <BarList data={byAspect} color="#187752" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">ASM membership intent</CardTitle>
              </CardHeader>
              <CardContent>
                <BarList data={byMembershipIntent} color="#cc2229" />
              </CardContent>
            </Card>
          </div>

          {(improvementThemes.length > 0 || didWellThemes.length > 0) && (
            <div className="grid gap-4 md:grid-cols-2">
              {didWellThemes.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">What people praised (by theme)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <BarList data={didWellThemes} color="#187752" />
                  </CardContent>
                </Card>
              )}
              {improvementThemes.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Improvement themes</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <BarList data={improvementThemes} color="#cc2229" />
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">What people did well / what to improve ({openResponses.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {openResponses.map((r) => (
                <div key={r.id} className="border-b pb-3 text-sm last:border-b-0 last:pb-0">
                  {r.did_well && (
                    <p>
                      <span className="font-medium">Did well: </span>
                      {r.did_well}
                    </p>
                  )}
                  {r.improvement_suggestion && (
                    <p className="mt-1">
                      <span className="font-medium">Improve: </span>
                      {r.improvement_suggestion}
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
