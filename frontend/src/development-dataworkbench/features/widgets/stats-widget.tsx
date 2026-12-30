import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { STATS_SHOWN } from "@/development-dataworkbench/live/backend";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ClaimValue } from "@/components/ui/claim-value";
import { cn } from "cn";
import { claimProps } from "@/development-dataworkbench/live/claim-props";

import { useElementLook } from "./element-look";
import { FIGURE_COLOR } from "./stat-widget";

const SIZES = {
  normal: "text-lg @[9rem]/tile:text-2xl",
  small: "text-base @[9rem]/tile:text-lg",
  large: "text-2xl @[9rem]/tile:text-[2rem]",
};

// A stats card (owner request 2026-12-09, after the bento reference): up to four key figures as
// tiles in one card, each with its label (a year or an economy) above a large number. Numbers go
// through ClaimValue (R-01) and every value carries its label (R-06). More rows than four stay in
// the data and show in the table view (Change visual); a line says how many.
// PROPOSED (R-35): pale blue tiles (--tint, ink-heading 14.6:1, ink-muted 6.4:1), 16px radius,
// one to three tiles in a row, four as two by two.
// Even rows: one, two or three tiles in a row; four as two by two (never three and an orphan).
// The designed columns, once the widget is wide enough for them (written whole, so Tailwind finds them).
const COLUMNS: Record<number, string> = {
  1: "@[34rem]:grid-cols-1",
  2: "@[34rem]:grid-cols-2",
  3: "@[34rem]:grid-cols-3",
  4: "@[34rem]:grid-cols-2",
};

export function StatsWidgetBody({ widget }: { widget: WidgetModel }) {
  const look = useElementLook();
  if (widget.content.type !== "stats") return null;
  const rows = widget.content.data;
  const shown = rows.slice(0, STATS_SHOWN);
  const more = rows.length - shown.length;
  return (
    <div className="@container flex h-full min-w-0 flex-col gap-2">
      <ul
        // As many tiles a row as fit at their least width, so a narrow widget stacks them (owner request
        // 2026-12-14) and a wide one keeps the designed columns.
        className={`grid flex-1 auto-rows-fr gap-2.5 grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))] ${COLUMNS[shown.length] ?? "@[34rem]:grid-cols-2"}`}
      >
        {shown.map((row, index) => (
          <li
            key={`${row.label}-${index}`}
            className="@container/tile flex min-w-0 flex-col justify-between gap-1.5 rounded-[var(--widget-radius-inner)] bg-tint p-2"
          >
            <span className="line-clamp-2 text-xs font-semibold break-words text-ink-muted">
              {row.label}
            </span>
            <span className={cn("flex flex-wrap items-baseline leading-none font-extrabold tracking-[-0.02em]", SIZES[look.size ?? "normal"], FIGURE_COLOR[look.color ?? "normal"])}>
              <ClaimValue value={row.value} {...claimProps(row.mark, widget.id)} />
              {row.unit && look.unit !== false ? <span className="ms-1 text-[0.6em] font-bold text-ink-muted">{row.unit}</span> : null}
            </span>
          </li>
        ))}
      </ul>
      {more > 0 ? (
        <p className="text-xs text-ink-muted">
          {messages.charts.statsMore(more)}
        </p>
      ) : null}
    </div>
  );
}
