"use client"

import { useState, useTransition } from "react"

import { zodResolver } from "@hookform/resolvers/zod"
import type { Control, FieldValues, Path } from "react-hook-form"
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

// Every interactive control below gets its colors spelled out explicitly
// (bg-white, text-[#0d1b3e], border-[#003087]/20 ...) rather than left on
// the shared ui components' defaults. Those defaults resolve through this
// site's dark-theme CSS variables when a visitor's OS is in dark mode --
// fine for the admin/dashboard, but this is a public, branded form (same
// reasoning as /receipt and /certificate), and it needs to look the same,
// legible way for everyone regardless of their system setting.
// The dark: bg-input/30 on these shared components' base classes isn't
// something an unprefixed bg-white override beats (different variant), so
// it's overridden explicitly too -- otherwise a visitor in OS dark mode
// still gets a dim, washed-out field here despite the rest of the page
// around it being deliberately light.
const FIELD_BASE =
  "border-[#003087]/20 bg-white text-[#0d1b3e] placeholder:text-[#5b6472] focus-visible:border-[#003087] focus-visible:ring-[#003087]/20 dark:bg-white dark:text-[#0d1b3e] dark:border-[#003087]/20"

const ACCENT = {
  red: { bar: "bg-[#cc2229]", chip: "bg-[#fdf1f1] text-[#9e1a1f]" },
  blue: { bar: "bg-[#003087]", chip: "bg-[#eef2fa] text-[#003087]" },
  gold: { bar: "bg-[#b9790a]", chip: "bg-[#fffaf0] text-[#8a5a00]" },
} as const

function SectionCard({
  accent,
  letter,
  title,
  children,
}: {
  accent: keyof typeof ACCENT
  letter: string
  title: string
  children: React.ReactNode
}) {
  const colors = ACCENT[accent]
  return (
    <div className="overflow-hidden rounded-xl border border-[#003087]/10 bg-white shadow-sm">
      <div className={`flex items-center gap-3 px-5 py-4 ${colors.chip}`}>
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${colors.bar}`}>
          {letter}
        </span>
        <h2 className="font-heading text-base font-semibold">{title}</h2>
      </div>
      <div className="space-y-7 px-5 py-6 sm:px-6">{children}</div>
    </div>
  )
}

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
    <div
      role="group"
      aria-label={`${minLabel} to ${maxLabel}`}
      className="flex items-center gap-2 overflow-x-auto rounded-lg bg-[#f7f9fc] px-3 py-3"
    >
      <span className="shrink-0 text-xs font-medium text-[#5b6472]">{minLabel}</span>
      {options.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          aria-label={n === min ? `${n} (${minLabel})` : n === max ? `${n} (${maxLabel})` : String(n)}
          onClick={() => onChange(n)}
          className={
            value === n
              ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#003087] text-sm font-semibold text-white shadow-[0_2px_8px_rgba(0,48,135,0.35)]"
              : "flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#003087]/15 bg-white text-sm font-medium text-[#0d1b3e] transition-colors hover:border-[#003087]/40 hover:bg-[#eef2fa]"
          }
        >
          {n}
        </button>
      ))}
      <span className="shrink-0 text-xs font-medium text-[#5b6472]">{maxLabel}</span>
    </div>
  )
}

// The 0-10 recommend question is the one rating scale too wide to fit as
// discrete buttons on a phone (11 of them), which meant relying on a
// horizontal scroll a visitor might not notice at all -- not "without
// stress" on mobile by any definition. A native range slider needs no
// scrolling at any width, has a single large thumb that's easy to drag with
// a thumb (the body part), and gets keyboard arrow-key support for free.
function NpsSlider({
  value,
  onChange,
  minLabel,
  maxLabel,
}: {
  value: number | undefined
  onChange: (n: number) => void
  minLabel: string
  maxLabel: string
}) {
  const current = value ?? 5
  return (
    <div className="rounded-lg bg-[#f7f9fc] px-4 py-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-medium text-[#5b6472]">{minLabel}</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#003087] text-sm font-bold text-white">
          {current}
        </span>
        <span className="text-xs font-medium text-[#5b6472]">{maxLabel}</span>
      </div>
      <input
        type="range"
        min={0}
        max={10}
        step={1}
        value={current}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={`${minLabel} to ${maxLabel}, currently ${current}`}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#003087]/15 accent-[#003087]"
        style={{
          // Visually fills the track up to the current value, so the
          // slider shows progress at a glance instead of a plain flat bar
          // with a floating thumb.
          background: `linear-gradient(to right, #003087 ${current * 10}%, rgba(0,48,135,0.15) ${current * 10}%)`,
        }}
      />
      <div className="mt-1 flex justify-between text-[10px] text-[#5b6472]">
        {Array.from({ length: 11 }, (_, i) => (
          <span key={i}>{i}</span>
        ))}
      </div>
    </div>
  )
}

function FieldSelect<T extends FieldValues>({
  control,
  name,
  label,
  options,
}: {
  control: Control<T>
  name: Path<T>
  label: React.ReactNode
  options: readonly string[]
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel className="font-medium text-[#0d1b3e]">{label}</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger className={`w-full ${FIELD_BASE}`}>
                <SelectValue placeholder="Select an option" />
              </SelectTrigger>
            </FormControl>
            <SelectContent className="border border-[#003087]/10 bg-white text-[#0d1b3e]">
              {options.map((o) => (
                <SelectItem key={o} value={o} className="focus:bg-[#eef2fa] focus:text-[#003087]">
                  {o}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function FeedbackForm() {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const form = useForm<FeedbackInput>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: { valuableAspects: [], didWell: "", improvementSuggestion: "", hpTrap: "" },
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
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {error && (
          <p className="rounded-lg border border-[#cc2229]/30 bg-[#fdf1f1] px-4 py-3 text-sm text-[#9e1a1f]">
            {error}
          </p>
        )}

        <SectionCard accent="red" letter="A" title="Participant Information">
          <FieldSelect control={form.control} name="heardAbout" options={HEARD_ABOUT_OPTIONS} label="1. How did you hear about the conference?" />
          <FieldSelect control={form.control} name="participationMode" options={PARTICIPATION_MODE_OPTIONS} label="2. How did you participate in the conference?" />
          <FieldSelect control={form.control} name="category" options={CATEGORY_OPTIONS} label="3. Which category best describes you?" />
        </SectionCard>

        <SectionCard accent="blue" letter="B" title="Conference Experience">
          <FormField
            control={form.control}
            name="overallRating"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="font-medium text-[#0d1b3e]">
                  4. Overall, how would you rate your experience at the ASM Nigeria Maiden Conference 2026?
                </FormLabel>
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
                <FormLabel className="font-medium text-[#0d1b3e]">
                  5. How would you rate the scientific quality and relevance of the presentations and discussions?
                </FormLabel>
                <FormControl>
                  <RatingScale min={1} max={5} value={field.value} onChange={field.onChange} minLabel="Poor" maxLabel="Excellent" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FieldSelect
            control={form.control}
            name="themeRelevance"
            options={THEME_RELEVANCE_OPTIONS}
            label={
              <>6. How relevant was the conference theme, &ldquo;One Health in Action,&rdquo; to your professional or academic interests?</>
            }
          />

          <FormField
            control={form.control}
            name="organisationRating"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="font-medium text-[#0d1b3e]">7. How would you rate the organisation of the conference?</FormLabel>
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
                <FormLabel className="font-medium text-[#0d1b3e]">
                  8. Which aspect of the conference did you find most valuable? (select all that apply)
                </FormLabel>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {VALUABLE_ASPECT_OPTIONS.map((o) => {
                    const checked = (field.value ?? []).includes(o)
                    return (
                      <label
                        key={o}
                        className={`flex cursor-pointer items-start gap-2 rounded-lg px-2 py-2 text-sm text-[#0d1b3e] transition-colors hover:bg-[#eef2fa] ${checked ? "bg-[#eef2fa]" : ""}`}
                      >
                        <Checkbox
                          checked={checked}
                          className="mt-0.5 border-[#003087]/30 bg-white data-checked:border-[#003087] data-checked:bg-[#003087] dark:bg-white"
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

          <FieldSelect
            control={form.control}
            name="networkingOpportunity"
            options={NETWORKING_OPPORTUNITY_OPTIONS}
            label="9. Did the conference provide opportunities for meaningful networking, collaboration or professional development?"
          />
        </SectionCard>

        <SectionCard accent="gold" letter="C" title="Impact and Future Engagement">
          <FormField
            control={form.control}
            name="recommendScore"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="font-medium text-[#0d1b3e]">
                  10. How likely are you to recommend future ASM Nigeria scientific conferences to colleagues and
                  professional networks?
                </FormLabel>
                <FormControl>
                  <NpsSlider value={field.value} onChange={field.onChange} minLabel="Not at all likely" maxLabel="Extremely likely" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FieldSelect
            control={form.control}
            name="membershipIntent"
            options={MEMBERSHIP_INTENT_OPTIONS}
            label="11. Are you willing to join or renew your membership with the American Society for Microbiology (ASM) for the 2026/2027 membership year?"
          />

          <FormField
            control={form.control}
            name="didWell"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="font-medium text-[#0d1b3e]">12. What is one thing we did particularly well?</FormLabel>
                <FormControl>
                  <Textarea rows={3} className={FIELD_BASE} {...field} />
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
                <FormLabel className="font-medium text-[#0d1b3e]">
                  13. What is one improvement you would recommend for future ASM Nigeria conferences?
                </FormLabel>
                <FormControl>
                  <Textarea rows={3} className={FIELD_BASE} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </SectionCard>

        {/* Honeypot -- hidden from real visitors */}
        <FormField
          control={form.control}
          name="hpTrap"
          render={({ field }) => (
            <FormItem className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
              <FormLabel>Leave this field empty</FormLabel>
              <FormControl>
                <Input tabIndex={-1} autoComplete="nope" {...field} />
              </FormControl>
            </FormItem>
          )}
        />

        <Button
          type="submit"
          disabled={isPending}
          className="w-full bg-[#003087] text-white shadow-[0_4px_16px_rgba(0,48,135,0.28)] hover:bg-[#001f5b]"
        >
          {isPending ? "Submitting..." : "Submit feedback"}
        </Button>
      </form>
    </Form>
  )
}
