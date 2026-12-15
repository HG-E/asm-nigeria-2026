// Plain inline SVG/CSS charts, no charting library -- these are simple
// enough (horizontal bars, one stacked bar) not to need one, and it keeps
// this admin page's bundle small. Colors come from the project's own brand
// tricolor (red/blue/gold/green) rather than a generic chart palette.
const BRAND = {
  red: "#cc2229",
  blue: "#003087",
  gold: "#b9790a",
  green: "#187752",
  track: "#e7ebf3",
}

export function BarList({
  data,
  color = BRAND.blue,
  valueSuffix = "",
}: {
  data: { label: string; value: number }[]
  color?: string
  valueSuffix?: string
}) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="text-[#0d1b3e]">{d.label}</span>
            <span className="shrink-0 font-semibold text-[#0d1b3e]">
              {d.value}
              {valueSuffix}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: BRAND.track }}>
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${(d.value / max) * 100}%`, background: color }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// Three ratings (out of 5) side by side, with the lowest one called out --
// reading three separate numbers in a list doesn't tell you which one is
// dragging the average down; seeing them side by side does, instantly.
export function RatingComparisonChart({
  ratings,
}: {
  ratings: { label: string; value: number }[]
}) {
  const lowest = Math.min(...ratings.map((r) => r.value))
  return (
    <div className="space-y-4">
      {ratings.map((r) => {
        const isLowest = r.value === lowest && ratings.some((other) => other.value !== lowest)
        return (
          <div key={r.label}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className={isLowest ? "font-semibold text-[#9e1a1f]" : "text-[#0d1b3e]"}>
                {r.label}
                {isLowest && " ⚠ lowest"}
              </span>
              <span className="shrink-0 font-semibold text-[#0d1b3e]">{r.value.toFixed(1)} / 5</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full" style={{ background: BRAND.track }}>
              <div
                className="h-full rounded-full"
                style={{ width: `${(r.value / 5) * 100}%`, background: isLowest ? BRAND.red : BRAND.blue }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

// The standard NPS visualization: the score itself, colored by how good it
// is, plus the promoter/passive/detractor split as one stacked bar so the
// composition behind the number is visible, not just the number alone.
export function NpsBreakdown({
  nps,
  promoters,
  passives,
  detractors,
  total,
}: {
  nps: number
  promoters: number
  passives: number
  detractors: number
  total: number
}) {
  const npsColor = nps >= 50 ? BRAND.green : nps >= 0 ? BRAND.gold : BRAND.red
  const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0)
  return (
    <div>
      <div className="flex items-baseline gap-3">
        <span className="text-4xl font-bold" style={{ color: npsColor }}>
          {nps}
        </span>
        <span className="text-muted-foreground text-sm">Net Promoter Score (-100 to 100)</span>
      </div>
      {total > 0 && (
        <>
          <div className="mt-4 flex h-4 w-full overflow-hidden rounded-full" style={{ background: BRAND.track }}>
            {detractors > 0 && <div style={{ width: `${pct(detractors)}%`, background: BRAND.red }} />}
            {passives > 0 && <div style={{ width: `${pct(passives)}%`, background: "#c9cfdb" }} />}
            {promoters > 0 && <div style={{ width: `${pct(promoters)}%`, background: BRAND.green }} />}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#5b6472]">
            <span><span className="inline-block h-2 w-2 rounded-full align-middle" style={{ background: BRAND.red }} /> Detractors (0-6): {detractors}</span>
            <span><span className="inline-block h-2 w-2 rounded-full align-middle" style={{ background: "#c9cfdb" }} /> Passives (7-8): {passives}</span>
            <span><span className="inline-block h-2 w-2 rounded-full align-middle" style={{ background: BRAND.green }} /> Promoters (9-10): {promoters}</span>
          </div>
        </>
      )}
    </div>
  )
}
