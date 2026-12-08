"use client"

import { useState, useTransition } from "react"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { submitFeedbackAction } from "@/app/feedback/actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  CATEGORY_OPTIONS,
  HEARD_ABOUT_OPTIONS,
  MEMBERSHIP_INTENT_OPTIONS,
  NETWORKING_OPPORTUNITY_OPTIONS,
  PARTICIPATION_MODE_OPTIONS,
  THEME_RELEVANCE_OPTIONS,
  VALUABLE_ASPECT_OPTIONS,
  feedbackSchema,
  type FeedbackInput,
} from "@/lib/validations/feedback"

// A row of selectable numbered buttons, the same shape a "Linear scale"
// question takes on a real Google Form -- built once here and reused for
// every rating question instead of four near-identical blocks of JSX.
function RatingScale({
  min,
  max,
  value,
  onChange,
  minLabel,
  maxLabel,
}: {
  min: number
  max: number
  value: number | undefined
  onChange: (n: number) => void
  minLabel: string
  maxLabel: string
}) {
  const options = Array.from({ length: max - min + 1 }, (_, i) => min + i)
  return (
    // minLabel/maxLabel sit in the SAME row as the buttons, directly next to
    // the first/last one, rather than a separate row aligned by the
    // container's edges. On a narrow screen (where 11 buttons for a 0-10
    // scale don't fit on one line) a separate label row kept sitting under
    // whichever button happened to wrap to the last line -- not the actual
    // min/max button -- which is exactly the misalignment reported. Keeping
    // every piece in one flex-nowrap, horizontally scrollable row means the
    // labels move together with their button no matter how narrow the
    // screen is, instead of wrapping onto a line of their own.
    <div role="group" aria-label={`${minLabel} to ${maxLabel}`} className="flex items-center gap-2 overflow-x-auto pb-1">
      <span className="text-muted-foreground shrink-0 text-xs">{minLabel}</span>
      {options.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          aria-label={n === min ? `${n} (${minLabel})` : n === max ? `${n} (${maxLabel})` : String(n)}
          onClick={() => onChange(n)}
          className={
            value === n
              ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#003087] text-sm font-semibold text-white"
              : "flex h-10 w-10 shrink-0 items-center justify-center rounded-md border text-sm font-medium text-[#0d1b3e] hover:bg-muted"
          }
        >
          {n}
        </button>
      ))}
      <span className="text-muted-foreground shrink-0 text-xs">{maxLabel}</span>
    </div>
  )
}

export function FeedbackForm() {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const form = useForm<FeedbackInput>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: { valuableAspects: [], didWell: "", improvementSuggestion: "", company: "" },
  })

  async function onSubmit(values: FeedbackInput) {
    setError(null)
    startTransition(async () => {
      const result = await submitFeedbackAction(values)
      if (result && "error" in result) {
        setError(result.error)
      }
    })
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        {error && <p className="text-destructive text-sm">{error}</p>}

        <div className="space-y-6">
          <h2 className="font-heading text-lg font-semibold text-[#0d1b3e]">Section A: Participant Information</h2>

          <FormField
            control={form.control}
            name="heardAbout"
            render={({ field }) => (
              <FormItem>
                <FormLabel>1. How did you hear about the conference?</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select an option" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {HEARD_ABOUT_OPTIONS.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="participationMode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>2. How did you participate in the conference?</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select an option" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {PARTICIPATION_MODE_OPTIONS.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>3. Which category best describes you?</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select an option" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="space-y-6">
          <h2 className="font-heading text-lg font-semibold text-[#0d1b3e]">Section B: Conference Experience</h2>

          <FormField
            control={form.control}
            name="overallRating"
            render={({ field }) => (
              <FormItem>
                <FormLabel>4. Overall, how would you rate your experience at the ASM Nigeria Maiden Conference 2026?</FormLabel>
                <FormControl>
                  <RatingScale min={1} max={5} value={field.value} onChange={field.onChange} minLabel="Poor" maxLabel="Excellent" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="scientificQualityRating"
            render={({ field }) => (
              <FormItem>
                <FormLabel>5. How would you rate the scientific quality and relevance of the presentations and discussions?</FormLabel>
                <FormControl>
                  <RatingScale min={1} max={5} value={field.value} onChange={field.onChange} minLabel="Poor" maxLabel="Excellent" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="themeRelevance"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  6. How relevant was the conference theme, &ldquo;One Health in Action,&rdquo; to your professional or
                  academic interests?
                </FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select an option" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {THEME_RELEVANCE_OPTIONS.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="organisationRating"
            render={({ field }) => (
              <FormItem>
                <FormLabel>7. How would you rate the organisation of the conference?</FormLabel>
                <FormControl>
                  <RatingScale min={1} max={5} value={field.value} onChange={field.onChange} minLabel="Poor" maxLabel="Excellent" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="valuableAspects"
            render={({ field }) => (
              <FormItem>
                <FormLabel>8. Which aspect of the conference did you find most valuable? (select all that apply)</FormLabel>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {VALUABLE_ASPECT_OPTIONS.map((o) => {
                    const checked = (field.value ?? []).includes(o)
                    return (
                      <label key={o} className="flex items-start gap-2 text-sm">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(c) => {
                            const current = field.value ?? []
                            field.onChange(c ? [...current, o] : current.filter((v) => v !== o))
                          }}
                        />
                        <span>{o}</span>
                      </label>
                    )
                  })}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="networkingOpportunity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  9. Did the conference provide opportunities for meaningful networking, collaboration or professional
                  development?
                </FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select an option" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {NETWORKING_OPPORTUNITY_OPTIONS.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="space-y-6">
          <h2 className="font-heading text-lg font-semibold text-[#0d1b3e]">Section C: Impact and Future Engagement</h2>

          <FormField
            control={form.control}
            name="recommendScore"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  10. How likely are you to recommend future ASM Nigeria scientific conferences to colleagues and
                  professional networks?
                </FormLabel>
                <FormControl>
                  <RatingScale
                    min={0}
                    max={10}
                    value={field.value}
                    onChange={field.onChange}
                    minLabel="Not at all likely"
                    maxLabel="Extremely likely"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="membershipIntent"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  11. Are you willing to join or renew your membership with the American Society for Microbiology (ASM)
                  for the 2026/2027 membership year?
                </FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select an option" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {MEMBERSHIP_INTENT_OPTIONS.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="didWell"
            render={({ field }) => (
              <FormItem>
                <FormLabel>12. What is one thing we did particularly well?</FormLabel>
                <FormControl>
                  <Textarea rows={3} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="improvementSuggestion"
            render={({ field }) => (
              <FormItem>
                <FormLabel>13. What is one improvement you would recommend for future ASM Nigeria conferences?</FormLabel>
                <FormControl>
                  <Textarea rows={3} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Honeypot -- hidden from real visitors */}
        <FormField
          control={form.control}
          name="company"
          render={({ field }) => (
            <FormItem className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <FormLabel>Company</FormLabel>
              <FormControl>
                <Input tabIndex={-1} autoComplete="off" {...field} />
              </FormControl>
            </FormItem>
          )}
        />

        <Button
          type="submit"
          disabled={isPending}
          className="w-full bg-[#003087] text-white hover:bg-[#001f5b]"
        >
          {isPending ? "Submitting..." : "Submit feedback"}
        </Button>
      </form>
    </Form>
  )
}
