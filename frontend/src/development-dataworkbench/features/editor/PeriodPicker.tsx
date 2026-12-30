import { useState } from "react";
import { CalendarRange, ChevronDown } from "lucide-react";
import { Popover, Slider } from "radix-ui";
import { cn } from "cn";

import {
  FIRST_YEAR,
  LAST_YEAR,
  MONTHS,
  formatMonths,
  formatPeriod,
  monthsIn,
  parsePeriod,
  type MonthPeriod,
} from "@/development-dataworkbench/domain/request";
import { messages } from "@/development-dataworkbench/platform/messages";

const m = messages.request;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const THUMB = `block size-5 cursor-grab rounded-full border-2 border-primary bg-card shadow-sm active:cursor-grabbing ${FOCUS}`;
const SELECT = `h-9 min-w-0 rounded-button border border-input bg-card px-2 text-sm text-ink tabular-nums pointer-coarse:h-11 pointer-coarse:text-base ${FOCUS}`;

// The period a report covers (owner request 2026-12-15; it was two lists of years): a small button
// that shows the period and opens a slider with a handle for each end. Radix gives the handles
// their slider role, arrow keys, and Page Up and Page Down for ten years (R-21). The handles cannot
// cross; on the same year the period is that one year. Months (owner request 2026-12-21) turns each end
// into a month and a year.
export function PeriodPicker({
  id,
  value,
  onChange,
}: {
  id: string;
  /** "2019 to 2023", "March 2022 to June 2023", one year or month, or "" for no period. */
  value: string;
  onChange: (period: string) => void;
}) {
  const period = parsePeriod(value);
  const months = monthsIn(value);
  // With no period there is nothing in the value to tell months from years, so the choice is held here.
  const [byMonth, setByMonth] = useState(false);
  const inMonths = months !== null || (byMonth && period.from === null);
  // A year typed elsewhere may be outside the usual range: the slider stretches to hold it.
  const min = Math.min(FIRST_YEAR, period.from ?? FIRST_YEAR);
  const max = Math.max(LAST_YEAR, period.to ?? LAST_YEAR);
  const from = period.from ?? min;
  const to = period.to ?? max;
  const chosen = period.from !== null;
  const ends: MonthPeriod = months ?? { from: period.from ?? max, to: period.to ?? max, fromMonth: 1, toMonth: 12 };
  const years = Array.from({ length: max - min + 1 }, (_, at) => max - at);

  const switchTo = (next: "years" | "months") => {
    setByMonth(next === "months");
    if (next === "months" && !months) onChange(formatMonths(ends));
    if (next === "years" && months) onChange(formatPeriod(months.from, months.to));
  };
  /** An end that passes the other one takes it along, so the first month is never after the last. */
  const setEnd = (end: "from" | "to", year: number, month: number) => {
    const next = end === "from" ? { ...ends, from: year, fromMonth: month } : { ...ends, to: year, toMonth: month };
    if (next.from * 12 + next.fromMonth > next.to * 12 + next.toMonth) {
      if (end === "from") Object.assign(next, { to: year, toMonth: month });
      else Object.assign(next, { from: year, fromMonth: month });
    }
    onChange(formatMonths(next));
  };

  return (
    <Popover.Root>
      <Popover.Trigger
        id={id}
        aria-label={`${m.period}: ${chosen ? value : m.periodAny}`}
        className={cn(
          "flex min-h-9 w-fit max-w-full items-center gap-2 rounded-button border border-input bg-card px-3 py-1 text-start text-sm pointer-coarse:min-h-11 tabular-nums",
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
          // The unit in use takes the focus, not the first one.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).querySelector<HTMLInputElement>("input:checked")?.focus();
          }}
          className="z-50 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col gap-4 rounded-xl border border-border bg-popover p-4 shadow-lg"
        >
          <div role="radiogroup" aria-label={m.periodUnit} className="grid grid-cols-2 gap-0.5 rounded-[8px] bg-surface-2 p-0.5">
            {(["years", "months"] as const).map((unit) => {
              const on = (unit === "months") === inMonths;
              return (
                <label key={unit} className="relative">
                  <input type="radio" name={`${id}-unit`} checked={on} onChange={() => switchTo(unit)} className="peer sr-only" />
                  <span
                    className={cn(
                      "flex min-h-7 cursor-pointer items-center justify-center rounded-[6px] text-[0.8125rem] pointer-coarse:min-h-11",
                      "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-focus-visible:outline-solid",
                      on ? "bg-card font-semibold text-ink-heading shadow-sm" : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {m.periodUnits[unit]}
                  </span>
                </label>
              );
            })}
          </div>
          {inMonths ? (
            <>
              {(["from", "to"] as const).map((end) => {
                const year = ends[end];
                const month = end === "from" ? ends.fromMonth : ends.toMonth;
                const name = end === "from" ? m.periodFrom : m.periodTo;
                return (
                  <div key={end} role="group" aria-label={name} className="grid grid-cols-[2.75rem_minmax(0,1fr)_5.25rem] items-center gap-2">
                    <span aria-hidden className="text-xs text-ink-muted">
                      {name}
                    </span>
                    <select aria-label={m.periodMonthLabel(name)} value={month} onChange={(event) => setEnd(end, year, Number(event.target.value))} className={SELECT}>
                      {MONTHS.map((label, at) => (
                        <option key={label} value={at + 1}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <select aria-label={m.periodYearLabel(name)} value={year} onChange={(event) => setEnd(end, Number(event.target.value), month)} className={SELECT}>
                      {years.map((one) => (
                        <option key={one} value={one}>
                          {one}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
              <p className="text-xs leading-5 text-ink-muted">{m.periodMonthsHint}</p>
            </>
          ) : (
            <>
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
            </>
          )}
          <div className="flex min-h-6 items-center justify-between text-xs text-ink-muted tabular-nums">
            <span aria-hidden>{inMonths ? "" : min}</span>
            {chosen ? (
              <button
                type="button"
                onClick={() => {
                  setByMonth(inMonths);
                  onChange("");
                }}
                className={cn("rounded-button px-2 py-1 font-semibold hover:text-ink pointer-coarse:min-h-11", FOCUS)}
              >
                {m.periodClear}
              </button>
            ) : null}
            <span aria-hidden>{inMonths ? "" : max}</span>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
