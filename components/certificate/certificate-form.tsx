"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type CertType = "participation" | "presentation" | "workshop" | "volunteer"

const COPY: Record<CertType, { label: string; placeholder: string; hint: string }> = {
  participation: {
    label: "Registration reference number",
    placeholder: "REG-ASM-ABJ-2026-XXX",
    hint: "The reference number from your conference registration.",
  },
  presentation: {
    label: "Abstract reference number",
    placeholder: "ASM-ABJ-2026-XXX-XXX",
    hint: "The reference number from the abstract submission. Co-authors can use this too — enter your own email below and your certificate will be issued in your own name.",
  },
  workshop: {
    label: "Registration reference number",
    placeholder: "REG-ASM-ABJ-2026-XXX",
    hint: "The reference number from your conference registration, with the workshop add-on.",
  },
  volunteer: {
    label: "Registration reference number",
    placeholder: "REG-ASM-ABJ-2026-XXX",
    hint: "The reference number from your volunteer registration.",
  },
}

const LABELS: Record<CertType, string> = {
  participation: "Participation",
  presentation: "Presentation",
  workshop: "Workshop",
  volunteer: "Volunteer",
}

export function CertificateForm({
  defaultType,
  previewToken,
}: {
  defaultType: CertType
  previewToken?: string
}) {
  const [type, setType] = useState<CertType>(defaultType)
  const copy = COPY[type]

  return (
    <form method="POST" action="/certificate/download" className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#eef2fa] p-1 sm:grid-cols-4 dark:bg-white/10">
        {(["participation", "presentation", "workshop", "volunteer"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={
              type === t
                ? "rounded-md bg-white px-2 py-2 text-center text-sm font-medium whitespace-nowrap text-[#003087] shadow-sm"
                : "text-muted-foreground hover:text-foreground rounded-md px-2 py-2 text-center text-sm font-medium whitespace-nowrap dark:text-white/70"
            }
          >
            {LABELS[t]}
          </button>
        ))}
      </div>
      <input type="hidden" name="type" value={type} />
      {previewToken && <input type="hidden" name="previewToken" value={previewToken} />}

      <div className="space-y-2">
        <Label htmlFor="referenceNumber">{copy.label}</Label>
        <Input
          id="referenceNumber"
          name="referenceNumber"
          placeholder={copy.placeholder}
          required
          className="focus-visible:border-[#003087] focus-visible:ring-[#003087]/20"
        />
        <p className="text-muted-foreground text-xs">{copy.hint}</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          className="focus-visible:border-[#003087] focus-visible:ring-[#003087]/20"
        />
      </div>
      <Button
        type="submit"
        className="w-full bg-[#003087] text-white shadow-[0_4px_16px_rgba(0,48,135,0.28)] hover:bg-[#001f5b]"
      >
        Download certificate
      </Button>
    </form>
  )
}
