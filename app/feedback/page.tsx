import Link from "next/link"

import { FeedbackForm } from "@/components/feedback/feedback-form"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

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
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/30 px-4 py-12">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle className="text-2xl">ASM Nigeria Maiden Conference 2026: Participant Feedback</CardTitle>
          <CardDescription>
            Theme: One Health in Action: Advancing Microbial Science for Human, Animal, Environmental, and Global
            Health.
            <br />
            <br />
            Thank you for being part of the maiden American Society for Microbiology (ASM) Nigeria Conference 2026!
            Your participation helped make this landmark scientific gathering a success. We would appreciate 2
            minutes of your time to share your experience.
            <br />
            <br />
            Your feedback will help us evaluate the conference, identify areas for improvement, and shape future
            scientific programmes and collaborations. Your responses will be treated confidentially and used for
            conference evaluation and planning purposes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {submitted ? (
            <Alert className="border-[#187752]/30 bg-[#f1faf5]">
              <AlertDescription className="text-[#0e5a3a]">
                Thank you for sharing your feedback! Your voice matters. Your contribution will help ASM Nigeria
                build an even stronger platform for scientific excellence, collaboration, mentorship and One Health
                innovation.
                <br />
                <br />
                One Health. One Future. One Scientific Community.
                <br />
                ASM Nigeria Conference Organising Committee
              </AlertDescription>
            </Alert>
          ) : (
            <FeedbackForm />
          )}
          <p className="text-muted-foreground mt-6 text-center text-sm">
            <Link href="/" className="underline underline-offset-4">
              ← Back to homepage
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
