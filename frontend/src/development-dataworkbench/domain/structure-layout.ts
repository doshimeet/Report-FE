// Pure TypeScript: no React, no strings (R-28, R-23).
//
// How the widgets of a guided report fill its pages (owner request 2026-12-22): all of them take the size
// of the page arrangement, and any one of them can have a width or a height of its own. The step's preview,
// the pages sent to the API and the picture of the report being made all come from here, so they agree.

import { PAGE_ARRANGEMENTS, arrangementCount, arrangementHeight, getArrangement, type PageArrangementId } from "./page-layout";
import { MAX_WIDGET_HEIGHT, PAGE_WIDTH, WIDGET_GAP, WIDGET_HEIGHT, WIDGET_WIDTH, type WidgetSize } from "./widget";
import { kindsOf, structureHeight, type WidgetStructure } from "./widget-structure";

/** The heights offered for one widget: a quarter, a third, a half and all of a vertical page. PROPOSED (R-35). */
export const STRUCTURE_HEIGHT_IDS = ["short", "medium", "tall", "page"] as const;
export type StructureHeightId = (typeof STRUCTURE_HEIGHT_IDS)[number];
const share = (rows: number) => Math.floor((MAX_WIDGET_HEIGHT - (rows - 1) * WIDGET_GAP) / rows);
export const STRUCTURE_HEIGHTS: Record<StructureHeightId, number> = {
  short: share(4),
  medium: WIDGET_HEIGHT,
  tall: share(2),
  page: MAX_WIDGET_HEIGHT,
};

/** The layout all the widgets share. */
export interface SharedLayout {
  layout: PageArrangementId;
  /** No pages: each widget is as high as its elements need. */
  freeform?: boolean;
}

/** True when the widget is a text or a figure alone, which is always as high as what is in it. */
export const heightFollowsContent = ({ elements }: Pick<WidgetStructure, "elements">) =>
  elements.length === 1 && ["text", "stat", "stats"].includes(elements[0].kind);

/** True when the widget has a width or a height of its own. */
export const hasOwnSize = ({ size, height }: WidgetStructure) => size !== undefined || height !== undefined;

/** The widget at the size of all the others. */
export function withoutOwnSize(widget: WidgetStructure): WidgetStructure {
  const { id, title, elements } = widget;
  return hasOwnSize(widget) ? { id, title, elements } : widget;
}

const sharedSize = ({ layout, freeform }: SharedLayout): WidgetSize => (freeform ? "half" : getArrangement(layout).size);
const sharedHeight = (widget: WidgetStructure, { layout, freeform }: SharedLayout) =>
  freeform || widget.elements.length === 1 ? structureHeight(kindsOf(widget)) : arrangementHeight(getArrangement(layout));

/** The width and height a widget is drawn at. */
export function placedSize(widget: WidgetStructure, shared: SharedLayout): { size: WidgetSize; height: number } {
  return { size: widget.size ?? sharedSize(shared), height: widget.height ?? sharedHeight(widget, shared) };
}

/** Gives a widget a width or a height. One that is the same as all the others is not kept as its own. */
export function resized(widget: WidgetStructure, change: { size?: WidgetSize; height?: number }, shared: SharedLayout): WidgetStructure {
  const { size, height } = { ...placedSize(widget, shared), ...change };
  return {
    ...withoutOwnSize(widget),
    ...(size === sharedSize(shared) ? {} : { size }),
    ...(heightFollowsContent(widget) || height === sharedHeight(widget, shared) ? {} : { height }),
  };
}

/**
 * The widgets by page, in their order. Rows are filled from left to right, and a page takes rows until its
 * height is used. A widget with no height of its own holds a whole place of the arrangement, also where it is
 * drawn lower, so with no widget of its own size each page has as many as the arrangement says.
 */
export function structurePages(widgets: readonly WidgetStructure[], shared: SharedLayout): WidgetStructure[][] {
  if (widgets.length === 0) return [];
  if (shared.freeform) return [[...widgets]];
  const place = arrangementHeight(getArrangement(shared.layout));
  const rows: { widgets: WidgetStructure[]; height: number }[] = [];
  let used = 0;
  for (const widget of widgets) {
    const width = WIDGET_WIDTH[placedSize(widget, shared).size];
    const height = widget.height ?? place;
    const row = rows.at(-1);
    // Three thirds and their gaps can come to a hair over the page.
    if (row && used + WIDGET_GAP + width <= PAGE_WIDTH + 0.001) {
      row.widgets.push(widget);
      row.height = Math.max(row.height, height);
      used += WIDGET_GAP + width;
    } else {
      rows.push({ widgets: [widget], height });
      used = width;
    }
  }
  const pages: WidgetStructure[][] = [];
  let filled = 0;
  for (const row of rows) {
    if (pages.length > 0 && filled + WIDGET_GAP + row.height <= MAX_WIDGET_HEIGHT) {
      pages[pages.length - 1].push(...row.widgets);
      filled += WIDGET_GAP + row.height;
    } else {
      pages.push([...row.widgets]);
      filled = row.height;
    }
  }
  return pages;
}

/** A widget of a report that exists, at the width and height it has there. */
export interface SizedStructure {
  widget: WidgetStructure;
  size: WidgetSize;
  height: number;
}

/**
 * The layout a report was made with, read from its widgets: the arrangement that fits most of them, and of
 * two that fit as many, the one nearest the fullest page. The widgets it does not fit keep their own size.
 */
export function layoutFrom(items: readonly SizedStructure[], fullestPage: number, freeform: boolean): { layout: PageArrangementId; widgets: WidgetStructure[] } {
  const fitted = PAGE_ARRANGEMENTS.map((arrangement) => {
    const widgets = items.map(({ widget, size, height }) => resized(widget, { size, height }, { layout: arrangement.id, freeform }));
    return {
      layout: arrangement.id,
      widgets,
      own: widgets.filter(hasOwnSize).length,
      away: Math.abs(arrangementCount(arrangement) - fullestPage),
    };
  });
  const [best] = fitted.sort((a, b) => a.own - b.own || a.away - b.away);
  return { layout: best.layout, widgets: best.widgets };
}
