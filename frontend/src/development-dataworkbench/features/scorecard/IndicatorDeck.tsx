import { ArrowUpRight, BarChart3 } from "lucide-react";
import { cn } from "cn";

import {
  INDICATOR_GROUPS,
  SCORECARD_INDICATORS,
  indicatorsIn,
  type ScorecardIndicator,
} from "@/development-dataworkbench/domain/scorecard-indicators";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ClaimValue } from "@/components/ui/claim-value";

import { INDICATOR_ICONS } from "./indicator-icons";

const m = messages.indicators;
const number = new Intl.NumberFormat("en-US"); // R-07: the same rule ClaimValue formats with.

// The Scorecard's 22 indicators as stat cards (owner request 2026-12-10), grouped as the jobs story
// groups them: the North Star, then foundations, an enabling environment and private capital. Each
// card numbers the indicator, names it, shows the latest value with its unit (R-06) through
// ClaimValue (R-01), and says in words where it stood at the start of the period, so the change
// never rests on colour or the arrow alone (R-20). Jobs leads as one wide navy card.
// Presentational (R-27). Contrast: ink-heading on white 15.9:1, ink-muted 7.1:1; white on navy 16:1,
// splash on navy 9.2:1.
// PROPOSED (R-35): 16px cards, one to three columns by width (the groups of 9, 6 and 6 fill whole rows).
export function IndicatorDeck({
  year,
  groupHeading: GroupHeading = "h3",
  tinted = false,
}: {
  year: number;
  /** The heading level for each group, one below the heading the deck sits under. */
  groupHeading?: "h3" | "h4";
  /** True when the deck sits on a tinted band (cards are white either way). */
  tinted?: boolean;
}) {
  const from = year - 4;
  return (
    <div className="flex flex-col gap-8">
      {INDICATOR_GROUPS.map((group) => {
        const items = indicatorsIn(group);
        const headingId = `indicators-${group}`;
        return (
          <section key={group} aria-labelledby={headingId} className="flex flex-col gap-3">
            <div className="flex items-baseline gap-3">
              <GroupHeading id={headingId} className="text-sm font-bold tracking-[0.12em] text-ink-heading uppercase">
                {m.groups[group]}
              </GroupHeading>
              <span className="text-xs font-semibold text-ink-muted">{m.count(items.length)}</span>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((indicator) => (
                <IndicatorCard
                  key={indicator.id}
                  indicator={indicator}
                  position={SCORECARD_INDICATORS.indexOf(indicator) + 1}
                  year={year}
                  from={from}
                  featured={group === "jobs"}
                  tinted={tinted}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function IndicatorCard({
  indicator,
  position,
  year,
  from,
  featured,
  tinted,
}: {
  indicator: ScorecardIndicator;
  position: number;
  year: number;
  from: number;
  featured: boolean;
  tinted: boolean;
}) {
  const name = m.names[indicator.id] ?? indicator.id;
  const unit = m.units[indicator.unit];
  const Icon = INDICATOR_ICONS[indicator.id] ?? BarChart3;
  return (
    <li
      className={cn(
        "flex min-w-0 flex-col justify-between gap-4 rounded-2xl p-5",
        featured
          ? "bg-navy text-white sm:col-span-2 lg:col-span-3 sm:flex-row sm:items-end"
          : cn("bg-card", tinted ? "shadow-[var(--widget-shadow)]" : "border border-border")
      )}
    >
      <div className="flex flex-col gap-3">
        <div className={cn("flex items-center gap-3", featured ? "justify-start" : "justify-between")}>
          <span
            className={cn(
              "inline-flex shrink-0 items-center justify-center rounded-xl",
              featured ? "size-12 bg-white/10 text-splash" : "size-10 bg-tint text-ink-heading"
            )}
          >
            <Icon aria-hidden className={featured ? "size-6" : "size-5"} />
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-bold",
              featured ? "bg-splash text-navy" : "bg-tint text-ink-heading"
            )}
          >
            {m.number(position)}
          </span>
        </div>
        <p className={cn("font-bold leading-snug", featured ? "text-2xl text-white" : "text-sm text-ink-heading")}>
          {name}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span
            className={cn(
              "leading-none font-extrabold tracking-[-0.02em]",
              featured ? "text-5xl text-white" : "text-3xl text-ink-heading"
            )}
          >
            <ClaimValue value={indicator.value} />
          </span>
          <span className={cn("text-sm font-semibold", featured ? "text-white/80" : "text-ink-muted")}>
            {unit}, {m.year(year)}
          </span>
        </p>
        <p className={cn("flex items-center gap-1 text-xs font-semibold", featured ? "text-splash" : "text-ink-muted")}>
          <ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
          {m.change(number.format(indicator.baseline), from)}
        </p>
      </div>
    </li>
  );
}
