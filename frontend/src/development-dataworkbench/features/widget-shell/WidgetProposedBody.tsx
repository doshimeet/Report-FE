import type { ReactNode } from "react";

import type { WidgetKind } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";

// Presentational (R-27). What a proposed widget shows before any data is fetched: its place in the
// report and what it will hold, never a value (R-09, R-37). A still, grey outline of its kind, as
// in a printed draft, so a page of proposed widgets reads as a report and nothing seems to load
// (owner request 2026-12-17; it was a dashed circle, which looked like a spinner). The outline is
// decorative: the words say what it is (R-20).

const LINE = "var(--line)";
const SHADE = "var(--tint-hover)";

type Outline = "bars" | "line" | "pie" | "scatter" | "figure" | "table" | "text" | "picture" | "map" | "combined";

const OUTLINE_OF: Record<WidgetKind, Outline> = {
  bar: "bars",
  chart: "bars",
  line: "line",
  area: "line",
  pie: "pie",
  scatter: "scatter",
  stat: "figure",
  stats: "figure",
  kpi: "figure",
  datatable: "table",
  table: "table",
  text: "text",
  richtext: "text",
  narrative: "text",
  image: "picture",
  "live-image": "picture",
  map: "map",
  "live-map": "map",
  "live-combined": "combined",
};

// Each outline is drawn in a 160 by 90 box.
const AXES = <path d="M14 8V80H154" fill="none" stroke={LINE} strokeWidth={1.5} />;

const DRAWINGS: Record<Outline, ReactNode> = {
  bars: (
    <>
      {AXES}
      {[34, 52, 44, 66, 58, 72].map((h, i) => (
        <rect key={i} x={26 + i * 21} y={80 - h} width={13} height={h} rx={2} fill={SHADE} stroke={LINE} />
      ))}
    </>
  ),
  line: (
    <>
      {AXES}
      <path d="M18 64L40 58L62 60L84 44L106 48L128 30L150 22V80H18Z" fill={SHADE} />
      <path d="M18 64L40 58L62 60L84 44L106 48L128 30L150 22" fill="none" stroke={LINE} strokeWidth={2.5} strokeLinejoin="round" />
    </>
  ),
  pie: (
    <>
      <circle cx={80} cy={45} r={32} fill="none" stroke={SHADE} strokeWidth={16} />
      <circle cx={80} cy={45} r={32} fill="none" stroke={LINE} strokeWidth={16} strokeDasharray="70 200" transform="rotate(-90 80 45)" />
    </>
  ),
  scatter: (
    <>
      {AXES}
      {[[30, 62], [44, 54], [56, 60], [70, 44], [82, 48], [96, 36], [108, 40], [122, 28], [138, 24], [64, 30]].map(([x, y]) => (
        <circle key={`${x}`} cx={x} cy={y} r={4} fill={SHADE} stroke={LINE} />
      ))}
    </>
  ),
  figure: (
    <>
      <rect x={20} y={24} width={78} height={22} rx={4} fill={SHADE} stroke={LINE} />
      <rect x={20} y={56} width={110} height={6} rx={3} fill={LINE} />
      <rect x={20} y={68} width={80} height={6} rx={3} fill={LINE} />
    </>
  ),
  table: (
    <>
      <rect x={8} y={8} width={144} height={12} rx={2} fill={SHADE} stroke={LINE} />
      {[0, 1, 2, 3].map((row) => (
        <g key={row} transform={`translate(0 ${30 + row * 15})`}>
          <rect x={14} width={60} height={5} rx={2.5} fill={LINE} />
          <rect x={98} width={22} height={5} rx={2.5} fill={LINE} />
          <rect x={128} width={18} height={5} rx={2.5} fill={LINE} />
        </g>
      ))}
    </>
  ),
  text: (
    <>
      {[140, 144, 132, 144, 96].map((w, i) => (
        <rect key={i} x={8} y={14 + i * 14} width={w} height={6} rx={3} fill={LINE} />
      ))}
    </>
  ),
  picture: (
    <>
      <rect x={20} y={8} width={120} height={74} rx={4} fill={SHADE} stroke={LINE} />
      <circle cx={52} cy={32} r={8} fill={LINE} />
      <path d="M26 76L64 44L88 64L106 52L134 76Z" fill={LINE} />
    </>
  ),
  combined: (
    <>
      <rect x={8} y={8} width={64} height={18} rx={4} fill={SHADE} stroke={LINE} />
      <rect x={82} y={10} width={70} height={5} rx={2.5} fill={LINE} />
      <rect x={82} y={20} width={50} height={5} rx={2.5} fill={LINE} />
      <path d="M8 34V82H152" fill="none" stroke={LINE} strokeWidth={1.5} />
      {[18, 30, 24, 38, 32, 42].map((h, i) => (
        <rect key={i} x={18 + i * 22} y={82 - h} width={14} height={h} rx={2} fill={SHADE} stroke={LINE} />
      ))}
    </>
  ),
  map: (
    <path
      d="M44 18L72 12L96 20L118 16L134 30L130 50L140 66L120 78L94 74L74 80L52 72L34 76L24 58L32 40Z"
      fill={SHADE}
      stroke={LINE}
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
  ),
};

/** The still outline of a kind on its own, decorative: the words beside it say what it is. */
export function KindOutline({ type: kind, className }: { type: WidgetKind; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 160 90" className={className}>
      {DRAWINGS[OUTLINE_OF[kind]]}
    </svg>
  );
}

export function WidgetProposedBody({ type: kind }: { type: WidgetKind }) {
  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-2 p-2 text-center">
      <KindOutline type={kind} className="max-h-40 min-h-0 w-full max-w-72 flex-1" />
      {/* One short line (owner request 2026-12-10). The kind stays for screen readers, and the
          footer's Proposed pill still marks the widget (R-37). */}
      <p className="shrink-0 text-xs font-medium text-ink-muted">
        <span className="sr-only">{messages.widget.proposedTitle(messages.kinds[kind].label)}. </span>
        {messages.widget.proposedEmpty}
      </p>
    </div>
  );
}
