import type { WidgetKind } from "@/atlas/domain/widget";
import type { AddWidgetInput, IndicatorRef, WidgetDisplay } from "@/atlas/services";
import { isStudioKind, STUDIO_KINDS } from "@/atlas/domain/studio-widget";

const displays: Partial<Record<WidgetKind, WidgetDisplay>> = {
  line: "line", bar: "bar", area: "area", scatter: "scatter", pie: "pie", map: "map", stats: "stats",
};

export const LIVE_PALETTE: readonly WidgetKind[] = [
  "narrative", "richtext", "kpi", "stats", "table", "chart", "line", "bar", "area", "pie", "scatter", "map",
  ...STUDIO_KINDS,
];

export const indicatorKey = ({ source = "data360", database, id }: IndicatorRef) =>
  `${source}/${database}/${id}`;

export function liveDisplay(kind: WidgetKind) {
  return displays[kind];
}

export function liveWidgetInput(kind: WidgetKind): AddWidgetInput {
  if (isStudioKind(kind)) {
    return { type: "studio", studio: { kind, ...(kind === "manual-chart" ? { variant: "bar" } : {}) },
      width: kind === "container" || kind === "page-break" || kind === "view-switcher" ? "full" : "half" };
  }
  const display = liveDisplay(kind);
  if (kind === "richtext") return { type: "narrative", by_hand: true, rich_text: true };
  if (kind === "narrative" || kind === "table" || kind === "kpi") return { type: kind };
  if (kind === "stats") return { type: "kpi", display, width: "full" };
  return { type: "chart", display, ...(kind === "map" ? { width: "full" } : {}) };
}
