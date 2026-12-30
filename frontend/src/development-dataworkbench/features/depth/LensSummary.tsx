import { SlidersHorizontal } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

const m = messages.depth;

export type LensRow = { label: string; values: string[] };

// The "Your lens" section's content: what the lens covers, row by row, and a way to change it (the
// New report card). Presentational (R-27).
export function LensSummary({ rows, onChangeLens }: { rows: LensRow[]; onChangeLens: () => void }) {
  const filled = rows.filter((row) => row.values.length > 0);
  return (
    <div className="flex w-full flex-col gap-5">
      {filled.length === 0 ? <p className="text-base text-ink-muted">{m.lensEmpty}</p> : null}
      <dl className="flex flex-col gap-4">
        {filled.map((row) => (
          <div key={row.label} className="flex flex-col gap-2">
            <dt className="text-xs font-bold tracking-[0.14em] text-ink-muted uppercase">{row.label}</dt>
            <dd className="flex flex-wrap gap-2">
              {row.values.map((value) => (
                <span key={value} className="rounded-full bg-card px-3 py-1 text-sm font-semibold text-ink-heading shadow-[var(--widget-shadow)]">
                  {value}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <Button type="button" variant="outline" onClick={onChangeLens} className="rounded-button">
          <SlidersHorizontal aria-hidden />
          {m.changeLens}
        </Button>
      </div>
    </div>
  );
}
