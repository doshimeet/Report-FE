// Pure TypeScript: no React, no strings (R-28, R-23).
//
// A PAGE TEMPLATE is a ready-made PAGE: rows of widgets (kind and size), at most 3 rows, using the
// existing kinds and sizes only. It carries no content: titles and sample copy come from the message
// catalogue and the widget defaults from the registry, in the feature layer (R-29). The
// templates are PROPOSED (R-35). Applying one appends its widgets to the end of the report.

import {
  WIDGET_GAP,
  WIDGET_HEIGHT,
  WIDGET_WIDTH,
  type Point,
  type WidgetKind,
  type WidgetSize,
} from "./widget";

export const PAGE_TEMPLATE_IDS = [
  "header-charts",
  "key-figures",
  "data-table",
  "text",
  "chart",
  "text-chart",
  "text-diagram",
] as const;
export type PageTemplateId = (typeof PAGE_TEMPLATE_IDS)[number];

/** What a template is mostly made of, for the gallery's filter chips (owner request 2026-12-10). */
export const TEMPLATE_CATEGORIES = ["text", "charts", "data"] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export interface TemplateSlot {
  kind: WidgetKind;
  size: WidgetSize;
}

export interface PageTemplate {
  id: PageTemplateId;
  category: TemplateCategory;
  /** Rows of slots, top to bottom, left to right. Each row is one page row (they add up to a page). */
  rows: readonly (readonly TemplateSlot[])[];
}

// The first three (owner request 2026-12-10, after "a header, 2 charts and text") have three rows: a
// vertical page holds three, so on a horizontal page they run onto a second page.
export const PAGE_TEMPLATES: readonly PageTemplate[] = [
  {
    id: "header-charts",
    category: "charts",
    rows: [
      [{ kind: "text", size: "full" }],
      [{ kind: "bar", size: "half" }, { kind: "line", size: "half" }],
      [{ kind: "text", size: "full" }],
    ],
  },
  {
    id: "key-figures",
    category: "data",
    rows: [
      [{ kind: "text", size: "full" }],
      [{ kind: "stat", size: "third" }, { kind: "stat", size: "third" }, { kind: "stat", size: "third" }],
      [{ kind: "area", size: "full" }],
    ],
  },
  {
    id: "data-table",
    category: "data",
    rows: [
      [{ kind: "text", size: "full" }],
      [{ kind: "datatable", size: "full" }],
      [{ kind: "text", size: "half" }, { kind: "pie", size: "half" }],
    ],
  },
  {
    id: "text",
    category: "text",
    rows: [[{ kind: "text", size: "full" }], [{ kind: "text", size: "half" }, { kind: "text", size: "half" }]],
  },
  {
    id: "chart",
    category: "charts",
    rows: [[{ kind: "bar", size: "full" }], [{ kind: "text", size: "half" }, { kind: "text", size: "half" }]],
  },
  {
    id: "text-chart",
    category: "charts",
    rows: [
      [{ kind: "text", size: "half" }, { kind: "bar", size: "half" }],
      [{ kind: "scatter", size: "half" }, { kind: "text", size: "half" }],
    ],
  },
  {
    id: "text-diagram",
    category: "charts",
    rows: [[{ kind: "text", size: "half" }, { kind: "pie", size: "half" }], [{ kind: "text", size: "full" }]],
  },
];

export function getPageTemplate(id: PageTemplateId): PageTemplate {
  const template = PAGE_TEMPLATES.find((t) => t.id === id);
  if (!template) throw new Error(`Unknown page template: ${id}`);
  return template;
}

/** The slots in reading order. */
export function templateSlots(template: PageTemplate): TemplateSlot[] {
  return template.rows.flat();
}

export function templateWidgetCount(template: PageTemplate): number {
  return templateSlots(template).length;
}

/** Freeform positions for the template's widgets, in reading order: the first row starts at
 *  `origin`, later rows follow one widget height plus gap lower, widgets in a row follow their
 *  width plus gap to the right. `origin` is the left edge and the first free y below the existing
 *  widgets, chosen by the caller with the same rule as the palette's Add button. */
export function templatePositions(template: PageTemplate, origin: Point): Point[] {
  const positions: Point[] = [];
  template.rows.forEach((row, rowIndex) => {
    let x = origin.x;
    const y = origin.y + rowIndex * (WIDGET_HEIGHT + WIDGET_GAP);
    for (const slot of row) {
      positions.push({ x, y });
      x += WIDGET_WIDTH[slot.size] + WIDGET_GAP;
    }
  });
  return positions;
}
