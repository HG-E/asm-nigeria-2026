"use server"

import { redirect } from "next/navigation"

import { getActiveConference } from "@/lib/conference"
import { createAdminClient } from "@/lib/supabase/admin"
import { feedbackSchema, type FeedbackInput } from "@/lib/validations/feedback"

export type FeedbackActionResult = { error: string } | { success: true }

// No-login, anonymous submission -- same shape as conference_registrations:
// the write goes through the service-role admin client, so there's no
// public RLS insert policy to reason about.
export async function submitFeedbackAction(input: FeedbackInput): Promise<FeedbackActionResult> {
  const parsed = feedbackSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check the form and try again." }
  }
  const data = parsed.data

  const conference = await getActiveConference()
  if (!conference) {
    return { error: "No active conference is configured. Please try again later." }
  }

  const admin = createAdminClient()
  const { error } = await admin.from("conference_feedback").insert({
    conference_id: conference.id,
    heard_about: data.heardAbout,
    participation_mode: data.participationMode,
    category: data.category,
    overall_rating: data.overallRating,
    scientific_quality_rating: data.scientificQualityRating,
    theme_relevance: data.themeRelevance,
    organisation_rating: data.organisationRating,
    valuable_aspects: data.valuableAspects,
    networking_opportunity: data.networkingOpportunity,
    recommend_score: data.recommendScore,
    membership_intent: data.membershipIntent,
    did_well: data.didWell || null,
    improvement_suggestion: data.improvementSuggestion || null,
  })

  if (error) {
    return { error: "Could not save your feedback. Please try again." }
  }

  redirect("/feedback?submitted=1")
}
