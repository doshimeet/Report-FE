import { messages } from "@/development-dataworkbench/platform/messages";

const m = messages.landing.hero;

// Browser-style window chrome. The dots and the URL pill are decorative (aria-hidden);
// the sample-data label stays exposed (R-37). Dot colours are the data/red, orange and blue
// tokens mixed with white, so no new colour is introduced.
const dots = [
  "bg-[color-mix(in_srgb,var(--chart-5)_30%,var(--card))]",
  "bg-[color-mix(in_srgb,var(--chart-4)_35%,var(--card))]",
  "bg-[color-mix(in_srgb,var(--chart-1)_30%,var(--card))]",
];

export function HeroChrome() {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-[color-mix(in_srgb,var(--hero-stage-warm)_45%,transparent)] px-3.5 py-2.5 min-[961px]:grid-cols-[1fr_auto_1fr] min-[961px]:px-5 min-[961px]:py-3">
      <span aria-hidden className="inline-flex items-center gap-2">
        {dots.map((dot) => (
          <i key={dot} className={`block size-[11px] rounded-full ${dot}`} />
        ))}
      </span>
      <span
        aria-hidden
        className="inline-flex min-w-0 items-center justify-center overflow-hidden rounded-full bg-muted px-4 py-1.5 text-xs text-ellipsis whitespace-nowrap text-muted-foreground min-[961px]:min-w-60"
      >
        {m.chromeUrl}
      </span>
      <span className="inline-flex items-center justify-end gap-1.5 text-xs font-medium whitespace-nowrap text-muted-foreground">
        <i aria-hidden className="block size-[7px] rounded-full bg-primary" />
        {m.sampleData}
      </span>
    </div>
  );
}
