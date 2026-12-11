import type { WidgetModel } from "@/atlas/domain/widget";
import { STATS_SHOWN } from "@/atlas/live/backend";
import { messages } from "@/atlas/platform/messages";
import { ClaimValue } from "@/components/ui/claim-value";

// A stats card (owner request 2026-12-09, after the bento reference): up to four key figures as
// tiles in one card, each with its label (a year or an economy) above a large number. Numbers go
// through ClaimValue (R-01) and every value carries its label (R-06). More rows than four stay in
// the data and show in the table view (Change visual); a line says how many.
// PROPOSED (R-35): pale blue tiles (--tint, ink-heading 14.6:1, ink-muted 6.4:1), 16px radius,
// one to three tiles in a row, four as two by two.
// Even rows: one, two or three tiles in a row; four as two by two (never three and an orphan).
const COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-2",
};

export function StatsWidgetBody({ widget }: { widget: WidgetModel }) {
  if (widget.content.kind !== "stats") return null;
  const rows = widget.content.data;
  if (rows.length === 0) {
    return (
      <p className="text-sm text-ink-muted">{messages.charts.statEmpty}</p>
    );
  }
  const shown = rows.slice(0, STATS_SHOWN);
  const more = rows.length - shown.length;
  return (
    <div className="flex h-full flex-col gap-2">
      <ul
        className={`grid flex-1 auto-rows-fr gap-2.5 ${COLUMNS[shown.length] ?? "grid-cols-2"}`}
      >
        {shown.map((row, index) => (
          <li
            key={`${row.label}-${index}`}
            className="flex min-w-0 flex-col justify-between gap-1.5 rounded-xl bg-tint p-2"
          >
            <span className="truncate text-xs font-semibold text-ink-muted">
              {row.label}
            </span>
            <span className="text-2xl leading-none font-extrabold tracking-[-0.02em] text-ink-heading">
              <ClaimValue value={row.value} />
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
