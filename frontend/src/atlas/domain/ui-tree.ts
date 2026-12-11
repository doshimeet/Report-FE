// Pure TypeScript: no React in the domain layer (R-28).
//
// The report as nested JSON (owner request 2026-12-11): route → page → section → widget. It is
// derived from the draft widgets and the layout the canvas draws, never stored, so it changes the
// moment a widget does. Only routes that hold widgets are listed; today that is the workspace.
// A report page has no sections of its own, so each row of widgets on a page is a section: widgets
// whose boxes overlap top to bottom share a row (owner decision 2026-12-11).

import { PAGE_HEADER_HEIGHT, PAGE_PADDING, type LayoutMode, type LayoutResult } from "./layout";
import { widgetHeight, widgetWidth, type WidgetContent, type WidgetModel, type WidgetSize } from "./widget";
import type { WidgetAnatomy } from "./widget-anatomy";

/** Bump when the shape changes, so readers can tell versions apart. */
export const UI_TREE_SCHEMA = "atlas.ui-tree/1";

export interface UiTreeWidget {
  id: string;
  kind: WidgetContent["kind"];
  title: string;
  description: string;
  citation: string;
  size: WidgetSize;
  /** Where it is drawn and how big, in canvas units. In the report modes x and y are measured from
   *  the top left of the page's content area; in freeform, from the canvas origin. */
  frame: { x: number; y: number; width: number; height: number };
  hidden: boolean;
  isSample: boolean;
  proposed: boolean;
  content: WidgetContent;
  anatomy: WidgetAnatomy | null;
}

export interface UiTreeSection {
  id: string;
  /** One-based, in reading order. */
  index: number;
  title: string;
  widgets: UiTreeWidget[];
}

export interface UiTreePage {
  id: string;
  /** One-based. */
  index: number;
  title: string;
  sections: UiTreeSection[];
}

export interface UiTreeRoute {
  path: string;
  title: string;
  report: { title: string; layoutMode: LayoutMode; orientation: string };
  pages: UiTreePage[];
}

export interface UiTree {
  schema: typeof UI_TREE_SCHEMA;
  counts: { routes: number; pages: number; sections: number; widgets: number };
  routes: UiTreeRoute[];
}

export interface UiTreeLabels {
  routeTitle: string;
  page: (n: number) => string;
  canvas: string;
  row: (n: number) => string;
  untitledReport: string;
}

interface Placed {
  widget: WidgetModel;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Rows: sorted top to bottom, a widget starts a new row when it begins below every box so far. */
export function groupRows<T extends { x: number; y: number; height: number }>(items: T[]): T[][] {
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: T[][] = [];
  let bottom = -Infinity;
  for (const item of sorted) {
    if (rows.length === 0 || item.y >= bottom - 1) {
      rows.push([item]);
      bottom = item.y + item.height;
    } else {
      rows[rows.length - 1].push(item);
      bottom = Math.max(bottom, item.y + item.height);
    }
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x));
}

/** The top left of a page's content area, inside its padding and header. */
function contentOrigin(origin: { x: number; y: number }): { x: number; y: number } {
  return { x: origin.x + PAGE_PADDING, y: origin.y + PAGE_PADDING + PAGE_HEADER_HEIGHT };
}

function widgetNode(placed: Placed, origin: { x: number; y: number }): UiTreeWidget {
  const w = placed.widget;
  return {
    id: w.id,
    kind: w.content.kind,
    title: w.title,
    description: w.description,
    citation: w.citation,
    size: w.size,
    frame: {
      x: Math.round(placed.x - origin.x),
      y: Math.round(placed.y - origin.y),
      width: Math.round(placed.width),
      height: Math.round(placed.height),
    },
    hidden: w.hidden,
    isSample: w.isSample,
    proposed: w.proposed === true,
    content: w.content,
    anatomy: w.anatomy ?? null,
  };
}

function pageNode(
  id: string,
  index: number,
  title: string,
  placed: Placed[],
  origin: { x: number; y: number },
  labels: UiTreeLabels
): UiTreePage {
  const sections = groupRows(placed).map((row, i) => ({
    id: `${id}-row-${i + 1}`,
    index: i + 1,
    title: labels.row(i + 1),
    widgets: row.map((p) => widgetNode(p, origin)),
  }));
  return { id, index, title, sections };
}

export function buildUiTree({
  path,
  reportTitle,
  widgets,
  layout,
  labels,
}: {
  path: string;
  reportTitle: string;
  /** Every widget in the draft, hidden ones included: they are on the canvas, drawn dimmed. */
  widgets: WidgetModel[];
  /** The layout the canvas draws for those widgets. */
  layout: LayoutResult;
  labels: UiTreeLabels;
}): UiTree {
  const byId = new Map(widgets.map((w) => [w.id, w]));
  const place = (id: string): Placed[] => {
    const widget = byId.get(id);
    const at = layout.positions[id];
    if (!widget || !at) return [];
    return [{ widget, x: at.x, y: at.y, width: widgetWidth(widget), height: widgetHeight(widget) }];
  };

  const pages: UiTreePage[] =
    layout.mode === "freeform"
      ? widgets.length
        ? [pageNode("canvas", 1, labels.canvas, widgets.flatMap((w) => place(w.id)), { x: 0, y: 0 }, labels)]
        : []
      : layout.pages.map((page) =>
          pageNode(page.id, page.index + 1, labels.page(page.index + 1), page.widgetIds.flatMap(place), contentOrigin(page.origin), labels)
        );

  const sections = pages.reduce((n, p) => n + p.sections.length, 0);
  const placedWidgets = pages.reduce((n, p) => n + p.sections.reduce((m, s) => m + s.widgets.length, 0), 0);
  return {
    schema: UI_TREE_SCHEMA,
    counts: { routes: 1, pages: pages.length, sections, widgets: placedWidgets },
    routes: [
      {
        path,
        title: labels.routeTitle,
        report: {
          title: reportTitle.trim() || labels.untitledReport,
          layoutMode: layout.mode,
          orientation: layout.orientation,
        },
        pages,
      },
    ],
  };
}

/** The tree as a pretty-printed JSON string, two-space indented. */
export function uiTreeJson(tree: UiTree): string {
  return JSON.stringify(tree, null, 2);
}

/** A file name for the downloaded JSON, from the report title. */
export function uiTreeFileName(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return `${base || "report"}.json`;
}
