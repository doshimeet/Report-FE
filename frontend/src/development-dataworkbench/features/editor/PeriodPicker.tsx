import { CalendarRange, ChevronDown } from "lucide-react";
import { Popover, Slider } from "radix-ui";
import { cn } from "cn";

import { FIRST_YEAR, LAST_YEAR, formatPeriod, parsePeriod } from "@/development-dataworkbench/domain/request";
import { messages } from "@/development-dataworkbench/platform/messages";

const m = messages.request;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const THUMB = `block size-5 cursor-grab rounded-full border-2 border-primary bg-card shadow-sm active:cursor-grabbing ${FOCUS}`;

// The years a report covers (owner request 2026-12-15; it was two lists of years): a small button
// that shows the period and opens a slider with a handle for each end. Radix gives the handles
// their slider role, arrow keys, and Page Up and Page Down for ten years (R-21). The handles cannot
// cross; on the same year the period is that one year.
export function PeriodPicker({
  id,
  value,
  onChange,
}: {
  id: string;
  /** "2019 to 2023", one year, or "" for no period. */
  value: string;
  onChange: (period: string) => void;
}) {
  const period = parsePeriod(value);
  // A year typed elsewhere may be outside the usual range: the slider stretches to hold it.
  const min = Math.min(FIRST_YEAR, period.from ?? FIRST_YEAR);
  const max = Math.max(LAST_YEAR, period.to ?? LAST_YEAR);
  const from = period.from ?? min;
  const to = period.to ?? max;
  const chosen = period.from !== null;

  return (
    <Popover.Root>
      <Popover.Trigger
        id={id}
        aria-label={`${m.period}: ${chosen ? value : m.periodAny}`}
        className={cn(
          "flex h-9 w-fit items-center gap-2 rounded-[6px] border border-input bg-card px-3 text-sm pointer-coarse:h-11 tabular-nums",
          chosen ? "text-ink" : "text-ink-muted",
          FOCUS,
        )}
      >
        <CalendarRange aria-hidden className="size-4 shrink-0 text-ink-muted" />
        {chosen ? value : m.periodAny}
        <ChevronDown aria-hidden className="size-4 shrink-0 text-ink-muted" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          aria-label={m.period}
          className="z-50 flex w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-3 rounded-xl border border-border bg-popover p-4 shadow-lg"
        >
          <div aria-hidden className="flex items-baseline justify-between">
            {[
              { label: m.periodFrom, year: from },
              { label: m.periodTo, year: to },
            ].map((end) => (
              <span key={end.label} className="flex items-baseline gap-1.5 text-xs text-ink-muted">
                {end.label}
                <span className="text-lg font-semibold text-ink-heading tabular-nums">{end.year}</span>
              </span>
            ))}
          </div>
          <Slider.Root
            min={min}
            max={max}
            step={1}
            value={[from, to]}
            onValueChange={([nextFrom, nextTo]) => onChange(formatPeriod(nextFrom, nextTo))}
            className="relative flex h-6 w-full touch-none items-center select-none"
          >
            <Slider.Track className="relative h-1 grow rounded-full bg-line">
              <Slider.Range className="absolute h-full rounded-full bg-primary" />
            </Slider.Track>
            <Slider.Thumb aria-label={m.periodFromLabel} className={THUMB} />
            <Slider.Thumb aria-label={m.periodToLabel} className={THUMB} />
          </Slider.Root>
          <div className="flex items-center justify-between text-xs text-ink-muted tabular-nums">
            <span aria-hidden>{min}</span>
            {chosen ? (
              <button
                type="button"
                onClick={() => onChange("")}
                className={cn("rounded-md px-2 py-1 font-semibold hover:text-ink", FOCUS)}
              >
                {m.periodClear}
              </button>
            ) : null}
            <span aria-hidden>{max}</span>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
