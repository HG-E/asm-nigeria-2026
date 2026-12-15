import { z } from "zod"

export const HEARD_ABOUT_OPTIONS = [
  "ASM Connect",
  "ASM bulk messages",
  "ASM Nigeria platform",
  "LinkedIn/Facebook",
  "Friend or colleague",
  "Country ambassador/committee members",
] as const

export const PARTICIPATION_MODE_OPTIONS = ["Physical (in-person)", "Virtual (online)"] as const

export const CATEGORY_OPTIONS = [
  "Undergraduate student",
  "Postgraduate student",
  "Early-career researcher",
  "Academic/Researcher",
  "Clinician/Healthcare professional",
  "Industry professional",
  "Policymaker/Development partner",
  "Other",
] as const

export const THEME_RELEVANCE_OPTIONS = [
  "Extremely relevant",
  "Very relevant",
  "Moderately relevant",
  "Slightly relevant",
  "Not relevant",
] as const

export const VALUABLE_ASPECT_OPTIONS = [
  "Keynote and plenary presentations",
  "Oral and poster presentations",
  "Pre-conference hands-on workshop",
  "Mentorship and career development",
  "Networking and collaboration opportunities",
  "Industry exhibitions and partnerships",
  "Fireside chat: One Health and policy discussions",
  "Post-conference hands-on",
] as const

export const NETWORKING_OPPORTUNITY_OPTIONS = [
  "Yes, to a great extent",
  "Yes, to some extent",
  "Very little",
  "Not at all",
] as const

export const MEMBERSHIP_INTENT_OPTIONS = [
  "Yes, I intend to become a new ASM member.",
  "Yes, I intend to renew my existing ASM membership.",
  "I am already a current ASM member.",
  "I am interested, but would like more information about ASM membership.",
  "No, not at this time.",
  "Undecided.",
] as const

export const feedbackSchema = z.object({
  heardAbout: z.enum(HEARD_ABOUT_OPTIONS, { message: "Please select how you heard about the conference." }),
  participationMode: z.enum(PARTICIPATION_MODE_OPTIONS, { message: "Please select how you participated." }),
  category: z.enum(CATEGORY_OPTIONS, { message: "Please select the category that describes you." }),
  overallRating: z.number().int().min(1).max(5),
  scientificQualityRating: z.number().int().min(1).max(5),
  themeRelevance: z.enum(THEME_RELEVANCE_OPTIONS, { message: "Please select an option." }),
  organisationRating: z.number().int().min(1).max(5),
  valuableAspects: z.array(z.enum(VALUABLE_ASPECT_OPTIONS)).min(1, "Please select at least one."),
  networkingOpportunity: z.enum(NETWORKING_OPPORTUNITY_OPTIONS, { message: "Please select an option." }),
  recommendScore: z.number().int().min(0).max(10),
  membershipIntent: z.enum(MEMBERSHIP_INTENT_OPTIONS, { message: "Please select an option." }),
  didWell: z.string().trim().max(2000).optional().or(z.literal("")),
  improvementSuggestion: z.string().trim().max(2000).optional().or(z.literal("")),
  // Honeypot -- hidden from real visitors via CSS. Named "hpTrap" (not
  // "company") so browser/phone autofill never fills it. Never a validation
  // error; the action rejects with an honest message if it is filled.
  hpTrap: z.string().optional(),
})
export type FeedbackInput = z.infer<typeof feedbackSchema>
