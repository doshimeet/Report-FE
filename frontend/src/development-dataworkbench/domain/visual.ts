// Pure TypeScript: no React in the domain layer (R-28).
//
// "Change visual" (R-10): sample widgets whose content is label and value rows can switch between
// these kinds with the same data. Key figure and map read the rows differently, and live API
// widgets carry server content, so they are left out (PROPOSED set, R-35).

import type { WidgetContent, WidgetKind } from "./widget";

export const VISUAL_KINDS = [
  "bar",
  "line",
  "area",
  "pie",
  "stats",
  "datatable",
] as const satisfies readonly WidgetKind[];
export type VisualKind = (typeof VISUAL_KINDS)[number];

export function isVisualKind(kind: WidgetKind): kind is VisualKind {
  return VISUAL_KINDS.some((k) => k === kind);
}

/** The same rows drawn as another visual, or null when the content cannot switch. */
export function switchVisualContent(content: WidgetContent, kind: WidgetKind): WidgetContent | null {
  if (!isVisualKind(kind) || !isVisualKind(content.type) || !("data" in content)) return null;
  return { type: kind, data: content.data.map((d) => ({ ...d })) } as WidgetContent;
}
