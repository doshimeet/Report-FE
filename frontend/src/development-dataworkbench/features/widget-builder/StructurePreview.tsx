import type { ReactNode } from "react";
import { cn } from "cn";

import type { ElementKind } from "@/development-dataworkbench/domain/widget-structure";

// Presentational (R-27). A widget as it will be put together, drawn small: one card, its title, and its
// elements inside it from top to bottom, each taking the room it takes in a report, so a text is a few
// thin lines beside a chart (owner request 2026-12-20). The elements have no boxes of their own: they are
// parts of one widget. Outlines only, never a value (R-09, R-37). Decorative: the elements are listed in
// words beside it (R-20).

const LINE = "fill-line-strong/70";
const SHADE = "fill-chosen/20";

/** One element, drawn in a box 120 wide. */
function Mark({ height, children }: { height: number; children: ReactNode }) {
  return (
    <svg viewBox={`0 0 120 ${height}`} className="block w-full">
      {children}
    </svg>
  );
}

const AXIS = <rect y={35} width={120} height={1} className={LINE} />;
const TREND = "M0 28L20 24L40 26L60 16L80 18L100 8L120 4";

const MARKS: Record<ElementKind, ReactNode> = {
  text: (
    <Mark height={11}>
      {[120, 112, 70].map((width, at) => (
        <rect key={at} y={at * 4.5} width={width} height={1.8} rx={0.9} className={LINE} />
      ))}
    </Mark>
  ),
  stat: (
    <Mark height={13}>
      <rect width={36} height={9} rx={2} className="fill-chosen/45" />
      <rect x={41} y={5.5} width={28} height={2} rx={1} className={LINE} />
    </Mark>
  ),
  stats: (
    <Mark height={15}>
      {[0, 42, 84].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <rect width={24} height={8} rx={2} className="fill-chosen/45" />
          <rect y={11} width={32} height={2} rx={1} className={LINE} />
        </g>
      ))}
    </Mark>
  ),
  bar: (
    <Mark height={36}>
      {[16, 24, 20, 30, 26, 33].map((height, at) => (
        <rect key={at} x={4 + at * 20} y={35 - height} width={12} height={height} rx={1} className={SHADE} />
      ))}
      {AXIS}
    </Mark>
  ),
  line: (
    <Mark height={36}>
      <path d={TREND} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-chosen/50" />
      {AXIS}
    </Mark>
  ),
  area: (
    <Mark height={36}>
      <path d={`${TREND}V35H0Z`} className={SHADE} />
      <path d={TREND} fill="none" strokeWidth={1.5} strokeLinejoin="round" className="stroke-chosen/50" />
      {AXIS}
    </Mark>
  ),
  scatter: (
    <Mark height={36}>
      {[[10, 28], [26, 22], [38, 26], [52, 16], [66, 20], [80, 11], [94, 14], [110, 6]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r={2.5} className="fill-chosen/35" />
      ))}
      {AXIS}
    </Mark>
  ),
  pie: (
    <Mark height={34}>
      <circle cx={60} cy={17} r={12} fill="none" strokeWidth={8} className="stroke-chosen/20" />
      <circle cx={60} cy={17} r={12} fill="none" strokeWidth={8} strokeDasharray="26 76" className="stroke-chosen/50" />
    </Mark>
  ),
  datatable: (
    <Mark height={27}>
      <rect width={120} height={6} rx={1} className={SHADE} />
      {[10, 17, 24].map((y) => (
        <g key={y} className={LINE}>
          <rect y={y} width={44} height={2} rx={1} />
          <rect x={72} y={y} width={18} height={2} rx={1} />
          <rect x={102} y={y} width={18} height={2} rx={1} />
        </g>
      ))}
    </Mark>
  ),
  map: (
    <Mark height={38}>
      <path
        d="M34 8L50 4L64 8L78 6L88 13L85 23L91 31L79 36L63 34L51 37L37 33L27 35L21 26L26 15Z"
        strokeWidth={1}
        strokeLinejoin="round"
        className="fill-chosen/20 stroke-chosen/40"
      />
    </Mark>
  ),
  image: (
    <Mark height={34}>
      <rect width={120} height={34} rx={2} className="fill-chosen/10" />
      <circle cx={30} cy={11} r={4} className={LINE} />
      <path d="M14 30L48 14L68 25L84 18L108 30Z" className={LINE} />
    </Mark>
  ),
};

export function StructurePreview({ elements, className }: { elements: readonly ElementKind[]; className?: string }) {
  return (
    <div aria-hidden className={cn("flex w-full flex-col gap-1.5 rounded-sm border border-line-strong/50 bg-card p-2", className)}>
      <span className="h-1 w-2/5 shrink-0 rounded-full bg-ink-muted/60" />
      {elements.length === 0 ? (
        <span className="min-h-8 flex-1 rounded-[3px] border border-dashed border-line-strong" />
      ) : (
        elements.map((kind, at) => <span key={at}>{MARKS[kind]}</span>)
      )}
    </div>
  );
}
