import Link from "next/link"

import { BrandMark } from "@/components/layout/brand-mark"
import { FeedbackForm } from "@/components/feedback/feedback-form"
import { Alert, AlertDescription } from "@/components/ui/alert"

// Same reasoning as app/register-conference/page.tsx -- the form's Server
// Action posts to this same URL, so this route must stay off the
// static/CDN cache path.
export const dynamic = "force-dynamic"

export const metadata = {
  title: "Feedback | ASM Nigeria 2026",
  description: "Share your feedback on the Maiden American Society for Microbiology Nigeria Conference 2026.",
  alternates: { canonical: "/feedback" },
  robots: { index: false, follow: false },
}

export default async function FeedbackPage(props: PageProps<"/feedback">) {
  const searchParams = await props.searchParams
  const submitted = searchParams.submitted === "1"

  return (
    // Explicit light gradient, same as /receipt, /certificate and
    // /register-conference -- this page previously used the generic
    // shadcn Card on a plain muted background, which (unlike those pages)
    // follows the visitor's OS dark-mode setting rather than staying
    // branded and legible either way. That mismatch, not a single bad
    // color choice, was the actual cause of the contrast complaint.
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-gradient-to-b from-white to-[#eef2fa] px-4 py-12">
      <div className="w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-[0_1px_3px_rgba(0,48,135,0.06),0_8px_32px_rgba(0,48,135,0.1)] ring-1 ring-[#003087]/10">
        <div className="flex h-1.5">
          <div className="flex-1 bg-[#cc2229]" />
          <div className="flex-1 bg-[#003087]" />
          <div className="flex-1 bg-[#f5a800]" />
          <div className="flex-1 bg-[#187752]" />
        </div>

        <div className="flex flex-col items-center gap-3 px-6 pt-8 pb-2 text-center sm:px-10">
          <BrandMark height={36} />
          <h1 className="font-heading text-2xl font-semibold text-[#0d1b3e] sm:text-3xl">
            ASM Nigeria Maiden Conference 2026
          </h1>
          <p className="text-base font-medium text-[#003087]">Participant Feedback</p>
          <p className="text-muted-foreground max-w-lg text-sm text-balance">
            Theme: One Health in Action: Advancing Microbial Science for Human, Animal, Environmental, and Global
            Health.
          </p>
        </div>

        <div className="px-6 pt-4 pb-10 sm:px-10">
          {submitted ? (
            <Alert className="border-[#187752]/30 bg-[#f1faf5]">
              <AlertDescription className="space-y-2 text-[#0e5a3a]">
                <p>
                  Thank you for sharing your feedback! Your voice matters. Your contribution will help ASM Nigeria
                  build an even stronger platform for scientific excellence, collaboration, mentorship and One
                  Health innovation.
                </p>
                <p>
                  One Health. One Future. One Scientific Community.
                  <br />
                  ASM Nigeria Conference Organising Committee
                </p>
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <p className="text-muted-foreground mb-8 text-sm leading-relaxed">
                Thank you for being part of the maiden American Society for Microbiology (ASM) Nigeria Conference
                2026! Your participation helped make this landmark scientific gathering a success. We would
                appreciate 2 minutes of your time to share your experience. Your responses will be treated
                confidentially and used for conference evaluation and planning purposes.
              </p>
              <FeedbackForm />
            </>
          )}
          <p className="text-muted-foreground mt-8 text-center text-sm">
            <Link href="/" className="underline underline-offset-4">
              ← Back to homepage
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
