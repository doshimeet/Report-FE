import { Clock, TriangleAlert } from "lucide-react";
import { cn } from "cn";

import type { IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import styles from "@/development-dataworkbench/live/generation.module.css";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import { Sparkline } from "./Sparkline";
import type { DataState } from "./use-data-check";

const d = messages.widgetBuilder.data;

function wordsFor(one: IndicatorData) {
  if (one.status === "loading") return one.phase === "finding" ? d.finding : one.phase === "fetching" ? d.fetching : d.loading;
  if (one.status === "failed") return d.failed(one.reason);
  if (one.status === "skipped") return d.skipped;
  if (one.status === "large") return one.most === null ? d.large(one.values, one.seconds) : d.tooLarge(one.values, one.most);
  const { values, economies, from, to } = one.shape;
  return values > 0 ? d.size(values, economies, from, to) : d.none;
}

export interface DataStatusProps {
  state: DataState;
  onCheckAgain: () => void;
  onSkip: () => void;
}

// Presentational (R-27). The data of the request as it arrives, one indicator at a time (owner requests
// 2026-12-21): what is being done for each, then the shape of its values and how many there are. The bar
// counts the indicators received. Polite status (R-19), and every state in words (R-20).
export function DataStatus({ state, onCheckAgain, onSkip, className }: DataStatusProps & { className?: string }) {
  if (state.status === "off") return null;
  const { data } = state;
  const loading = data.filter((one) => one.status === "loading").length;
  const arrived = data.length - loading;
  const incomplete = data.some((one) => one.status === "failed" || one.status === "skipped");
  return (
    <section aria-label={d.title} className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex min-h-7 items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm leading-5 font-semibold text-ink-heading">{d.title}</h3>
          <p role="status" className="text-xs leading-5 text-ink-muted">{loading > 0 ? d.arrived(arrived, data.length) : d.from}</p>
        </div>
        {loading > 0 || incomplete ? (
          <Button type="button" variant="outline" size="xs" className="pointer-coarse:min-h-11" onClick={loading > 0 ? onSkip : onCheckAgain}>
            {loading > 0 ? d.skip : d.again}
          </Button>
        ) : null}
      </div>
      {loading > 0 ? (
        <div role="progressbar" aria-label={d.progressLabel} aria-valuemin={0} aria-valuemax={data.length} aria-valuenow={arrived} className={cn("h-1 rounded-full bg-line", styles.track)}>
          {arrived > 0 ? (
            <span className="block h-full rounded-full bg-chosen transition-[width] duration-500" style={{ width: `${(arrived / data.length) * 100}%` }} />
          ) : (
            <span className={cn("rounded-full bg-chosen", styles.moving)} />
          )}
        </div>
      ) : null}
      <ul className="flex flex-col divide-y divide-line">
        {data.map((one) => {
          const ready = one.status === "ready" && one.shape.values > 0;
          return (
            <li key={one.indicator} className="flex min-w-0 items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[0.8125rem] leading-5 break-words text-ink" title={one.indicator}>
                  {one.indicator}
                </span>
                <span className={ready ? "sr-only" : "block text-xs leading-5 break-words text-ink-muted"}>{wordsFor(one)}</span>
                {/* All is well: the count alone. The economies and years are those of the request. */}
                {ready ? (
                  <span aria-hidden className="block text-xs leading-5 text-ink-muted tabular-nums">
                    {d.count(one.shape.values)}
                  </span>
                ) : null}
              </span>
              {one.status === "loading" ? (
                <span aria-hidden className={cn("h-[22px] w-[72px] shrink-0 bg-surface-2", styles.making)} />
              ) : ready ? (
                <Sparkline values={one.values} />
              ) : one.status === "large" && one.most === null ? (
                <Clock aria-hidden className="size-4 shrink-0 text-ink-muted" />
              ) : (
                <TriangleAlert aria-hidden className="size-4 shrink-0 text-warning" />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
