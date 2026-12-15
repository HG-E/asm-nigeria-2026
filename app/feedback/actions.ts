"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { getActiveConference } from "@/lib/conference"
import { createAdminClient } from "@/lib/supabase/admin"
import { feedbackSchema, type FeedbackInput } from "@/lib/validations/feedback"

export type FeedbackActionResult = { error: string } | { success: true }

const IP_WINDOW_MS = 60 * 60 * 1000 // 1 hour
// Lower than conference_registrations' 5/hour -- a real person only ever
// has one legitimate reason to submit this form once, so this exists purely
// to blunt scripted/repeat submissions skewing the NPS and averages, not to
// accommodate retries the way a payment-receipt upload does.
const IP_MAX_SUBMISSIONS = 3

async function getClientIp(): Promise<string | null> {
  const headerList = await headers()
  const forwardedFor = headerList.get("x-forwarded-for")
  if (forwardedFor) return forwardedFor.split(",")[0]?.trim() || null
  return headerList.get("x-real-ip")
}

// No-login, anonymous submission -- same shape as conference_registrations:
// the write goes through the service-role admin client, so there's no
// public RLS insert policy to reason about.
export async function submitFeedbackAction(input: FeedbackInput): Promise<FeedbackActionResult> {
  const parsed = feedbackSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check the form and try again." }
  }
  const data = parsed.data

  // Honeypot tripped. Never fake success: a real visitor whose autofill
  // reached the hidden field would think their feedback was saved.
  if (data.hpTrap) {
    console.warn("[feedback] honeypot tripped, submission rejected")
    return {
      error:
        "We could not save your feedback. Please refresh the page and try again, or email asmnigeriaonehealth@gmail.com.",
    }
  }

  const conference = await getActiveConference()
  if (!conference) {
    return { error: "No active conference is configured. Please try again later." }
  }

  const admin = createAdminClient()
  const ip = await getClientIp()

  if (ip) {
    const { count } = await admin
      .from("conference_feedback")
      .select("id", { count: "exact", head: true })
      .eq("ip_address", ip)
      .gte("created_at", new Date(Date.now() - IP_WINDOW_MS).toISOString())
    if ((count ?? 0) >= IP_MAX_SUBMISSIONS) {
      return { error: "Too many submissions from this connection recently. Please try again later." }
    }
  }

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
    ip_address: ip,
  })

  if (error) {
    return { error: "Could not save your feedback. Please try again." }
  }

  redirect("/feedback?submitted=1")
}
