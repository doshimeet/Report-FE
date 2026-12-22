// Pure TypeScript: no React, no strings (R-28, R-23).
//
// Ready-made widgets (owner request 2026-12-22: templates are configured widget by widget). Each is a
// widget made of elements, a start for the person to change before it goes into the report. The list is
// PROPOSED (R-35).

import type { ElementKind } from "./widget-structure";

export const WIDGET_TEMPLATES = [
  { id: "headline", elements: ["stat", "line", "text"] },
  { id: "comparison", elements: ["bar", "text"] },
  { id: "trend", elements: ["line", "text"] },
  { id: "place", elements: ["map", "stats"] },
  { id: "evidence", elements: ["line", "datatable"] },
  { id: "share", elements: ["pie", "text"] },
  { id: "figures", elements: ["stats"] },
  { id: "table", elements: ["datatable"] },
  { id: "commentary", elements: ["text"] },
] as const satisfies readonly { id: string; elements: readonly ElementKind[] }[];
export type WidgetTemplateId = (typeof WIDGET_TEMPLATES)[number]["id"];
