import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard, StatGrid } from "@/components/dashboard/stat-card"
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
  return Object.entries(counts).sort((a, b) => b[1] - a[1])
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
  const nps = total > 0 ? Math.round(((promoters - detractors) / total) * 100) : 0

  const avgOverall = average(responses.map((r) => r.overall_rating))
  const avgQuality = average(responses.map((r) => r.scientific_quality_rating))
  const avgOrganisation = average(responses.map((r) => r.organisation_rating))

  const byCategory = tally(responses.map((r) => r.category))
  const byHeardAbout = tally(responses.map((r) => r.heard_about))
  const byMembershipIntent = tally(responses.map((r) => r.membership_intent))
  const byAspect = tally(responses.flatMap((r) => r.valuable_aspects))

  const openResponses = responses.filter((r) => r.did_well || r.improvement_suggestion)

  return (
    <div className="space-y-8">
      <PageHeader title="Conference Feedback" description="Responses from the post-conference participant feedback form." />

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
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Scientific quality (avg. {avgQuality.toFixed(1)} / 5)</CardTitle>
                <CardDescription>By participant category</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1 text-sm">
                  {byCategory.map(([k, v]) => (
                    <li key={k} className="flex justify-between">
                      <span>{k}</span>
                      <span className="text-muted-foreground">{v}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">How people heard about the conference</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1 text-sm">
                  {byHeardAbout.map(([k, v]) => (
                    <li key={k} className="flex justify-between">
                      <span>{k}</span>
                      <span className="text-muted-foreground">{v}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">ASM membership intent</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1 text-sm">
                  {byMembershipIntent.map(([k, v]) => (
                    <li key={k} className="flex justify-between gap-4">
                      <span>{k}</span>
                      <span className="text-muted-foreground">{v}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Most valuable aspects</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1 text-sm">
                  {byAspect.map(([k, v]) => (
                    <li key={k} className="flex justify-between gap-4">
                      <span>{k}</span>
                      <span className="text-muted-foreground">{v}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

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
