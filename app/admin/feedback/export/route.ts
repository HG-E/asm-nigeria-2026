import { NextResponse } from "next/server"

import { toCsv, type ExportCell } from "@/lib/exports/format"
import { requireRole } from "@/lib/auth"
import { createClient } from "@/lib/supabase/server"

const HEADERS = [
  "Submitted at",
  "Heard about",
  "Participation mode",
  "Category",
  "Overall rating",
  "Scientific quality rating",
  "Theme relevance",
  "Organisation rating",
  "Valuable aspects",
  "Networking opportunity",
  "Recommend score (0-10)",
  "Membership intent",
  "Did well",
  "Improvement suggestion",
]

export async function GET() {
  await requireRole("admin")
  const supabase = await createClient()

  const { data: conference } = await supabase.from("conferences").select("id").eq("is_active", true).maybeSingle()
  const { data: rows } = conference
    ? await supabase
        .from("conference_feedback")
        .select("*")
        .eq("conference_id", conference.id)
        .order("created_at", { ascending: true })
    : { data: [] }

  const csvRows: ExportCell[][] = (rows ?? []).map((r) => [
    r.created_at,
    r.heard_about,
    r.participation_mode,
    r.category,
    r.overall_rating,
    r.scientific_quality_rating,
    r.theme_relevance,
    r.organisation_rating,
    r.valuable_aspects.join("; "),
    r.networking_opportunity,
    r.recommend_score,
    r.membership_intent,
    r.did_well,
    r.improvement_suggestion,
  ])

  const csv = toCsv(HEADERS, csvRows)
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="asm-nigeria-2026-feedback.csv"',
    },
  })
}
