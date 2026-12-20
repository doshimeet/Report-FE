// Pure TypeScript: no React in the domain layer (R-28).
//
// The report as nested JSON (owner request 2026-12-11): route → page → section → widget. It is
// derived from the draft widgets and the layout the canvas draws, never stored, so it changes the
// moment a widget does. Edited in Dev mode, it is turned back into the report by ui-tree-edit.ts.
// Only routes that hold widgets are listed; today that is the workspace.
// A report page has no sections of its own, so each row of widgets on a page is a section: widgets
// whose boxes overlap top to bottom share a row (owner decision 2026-12-11).
// Reviewer feedback 2026-12-12: the root carries its id, the query and the version; every node names
// itself with `entity_type`; a widget has the catalogue widget it is made from (`widget_id`) and its
// own readable id (`widget_instance_id`). Keys are snake_case throughout.

import { PAGE_HEADER_HEIGHT, PAGE_PADDING, type LayoutMode, type LayoutResult } from "./layout";
import { visualTemplateOf } from "./widget-anatomy";
import {
  WIDGET_TYPE_IDS,
  widgetHeight,
  widgetWidth,
  type WidgetContent,
  type WidgetModel,
  type WidgetSize,
} from "./widget";

/** Bump when the shape changes, so readers can tell formats apart. The report's own revision is
 *  `version`. */
export const UI_TREE_SCHEMA = "dataworkbench.ui-tree/3";

export interface UiTreeWidget {
  entity_type: "widget";
  /** The catalogue widget this one is made from, for example "bar-chart". */
  widget_id: string;
  /** This widget in this report, for example "bar-chart-01". */
  widget_instance_id: string;
  kind: WidgetContent["kind"];
  /** How the data are drawn: "bar", "line", "area", "pie", "scatter", "stat", "datatable", "map",
   *  "image", "kpi", "table" and so on; "text" for a text. Read from the content. */
  visual: string;
  /** The page template the widget was added with, by id, or null when it was added on its own. */
  template: string | null;
  /** What the chart's legend lists: the series, or a pie's slices. Null for a widget with no legend. */
  legend: string[] | null;
  title: string;
  description: string;
  citation: string;
  size: WidgetSize;
  /** Where it is drawn and how big, in canvas units. In the report modes x and y are measured from
   *  the top left of the page's content area; in freeform, from the canvas origin. */
  frame: { x: number; y: number; width: number; height: number };
  hidden: boolean;
  /** Left out for a widget of the API, which is never sample data. */
  is_sample?: boolean;
  proposed: boolean;
  /** The widget's content and anatomy, with their keys in snake_case. */
  content: unknown;
  anatomy: unknown;
  /** The order, removal and formatting of its title, description, content and source. Only when the
   *  person changed them. */
  sections?: unknown;
}

export interface UiTreeSection {
  entity_type: "section";
  section_id: string;
  /** One-based, in reading order. */
  index: number;
  title: string;
  widgets: UiTreeWidget[];
}

export interface UiTreePage {
  entity_type: "page";
  page_id: string;
  /** One-based. */
  index: number;
  title: string;
  sections: UiTreeSection[];
}

export interface UiTreeRoute {
  entity_type: "route";
  path: string;
  title: string;
  pages: UiTreePage[];
}

/** The report's revision: 1 for a first draft, one more each time a finalised report is changed. */
export interface UiTreeVersion {
  number: number;
  status: "draft" | "final";
}

export interface UiTree {
  schema: typeof UI_TREE_SCHEMA;
  root_id: string;
  entity_type: "report";
  version: number;
  status: UiTreeVersion["status"];
  /** The person's request, in their own words. */
  query: string;
  title: string;
  layout_mode: LayoutMode;
  orientation: string;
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

/** The same value with every object key in snake_case. */
function snakeKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(snakeKeys);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase(),
      snakeKeys(item),
    ])
  );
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

/** What a chart's legend lists: its series when there are several (or any, from the API), a pie's
 *  slices. Null for a widget that has no legend. */
export function legendOf(widget: WidgetModel): string[] | null {
  const { content } = widget;
  switch (content.kind) {
    case "bar":
    case "line":
    case "area":
      return content.series && content.series.length > 0 ? content.series.map((s) => s.name) : null;
    case "pie":
      return content.data.map((d) => d.label);
    case "chart": {
      const held = content.api.content;
      if (!held || !("series" in held) || !Array.isArray(held.series)) return null;
      if (held.chart_type === "pie") return held.series[0]?.points.map((p) => p.x) ?? null;
      return held.series.map((s) => s.name);
    }
    default:
      return null;
  }
}

function widgetNode(placed: Placed, origin: { x: number; y: number }): UiTreeWidget {
  const w = placed.widget;
  return {
    entity_type: "widget",
    widget_id: WIDGET_TYPE_IDS[w.content.kind],
    // Widgets of the API are not numbered here: they keep the id the API gave them.
    widget_instance_id: w.instanceId ?? w.id,
    kind: w.content.kind,
    visual: visualTemplateOf(w) ?? "text",
    template: w.template ?? null,
    legend: legendOf(w),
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
    ...("api" in w.content ? {} : { is_sample: w.isSample }),
    proposed: w.proposed === true,
    content: snakeKeys(w.content),
    anatomy: snakeKeys(w.anatomy ?? null),
    ...(w.sections ? { sections: snakeKeys(w.sections) } : {}),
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
    entity_type: "section" as const,
    section_id: `${id}-section-${i + 1}`,
    index: i + 1,
    title: labels.row(i + 1),
    widgets: row.map((p) => widgetNode(p, origin)),
  }));
  return { entity_type: "page", page_id: id, index, title, sections };
}

export function buildUiTree({
  rootId,
  query,
  version,
  path,
  reportTitle,
  widgets,
  layout,
  labels,
}: {
  rootId: string;
  query: string;
  version: UiTreeVersion;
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
        ? [pageNode("page-1", 1, labels.canvas, widgets.flatMap((w) => place(w.id)), { x: 0, y: 0 }, labels)]
        : []
      : layout.pages.map((page) =>
          pageNode(`page-${page.index + 1}`, page.index + 1, labels.page(page.index + 1), page.widgetIds.flatMap(place), contentOrigin(page.origin), labels)
        );

  const sections = pages.reduce((n, p) => n + p.sections.length, 0);
  const placedWidgets = pages.reduce((n, p) => n + p.sections.reduce((m, s) => m + s.widgets.length, 0), 0);
  return {
    schema: UI_TREE_SCHEMA,
    root_id: rootId,
    entity_type: "report",
    version: version.number,
    status: version.status,
    query: query.trim(),
    title: reportTitle.trim() || labels.untitledReport,
    layout_mode: layout.mode,
    orientation: layout.orientation,
    counts: { routes: 1, pages: pages.length, sections, widgets: placedWidgets },
    routes: [
      {
        entity_type: "route",
        path,
        title: labels.routeTitle,
        pages,
      },
    ],
  };
}

/** The part of the report Dev mode shows: the page or the widget selected on the canvas. */
export type UiTreeScope = { kind: "page"; pageId: string } | { kind: "widget"; instanceId: string };

/** Where the scope sits in a tree: the list that holds it and its place there. Null when it is not there.
 *  Read by entity, so it works on the parsed JSON of a tree too. */
function placeOf(tree: Pick<UiTree, "routes">, scope: UiTreeScope): { list: (UiTreePage | UiTreeWidget)[]; index: number } | null {
  for (const { pages } of tree.routes) {
    if (scope.kind === "page") {
      const index = pages.findIndex((page) => page.page_id === scope.pageId);
      if (index >= 0) return { list: pages, index };
      continue;
    }
    for (const page of pages) {
      for (const { widgets } of page.sections) {
        const index = widgets.findIndex((widget) => widget.widget_instance_id === scope.instanceId);
        if (index >= 0) return { list: widgets, index };
      }
    }
  }
  return null;
}

/** The selected page or widget, or null when it is no longer in the report. */
export function scopeNode(tree: UiTree, scope: UiTreeScope | null): UiTreePage | UiTreeWidget | null {
  const place = scope && placeOf(tree, scope);
  return place ? place.list[place.index] : null;
}

/** The whole report with the scope's part replaced, so an edit of one part is checked and applied like an
 *  edit of the report. `part` is what the person typed, so it may be any JSON. */
export function withScopeNode(tree: UiTree, scope: UiTreeScope, part: unknown): UiTree {
  const copy = JSON.parse(JSON.stringify(tree)) as UiTree;
  const place = placeOf(copy, scope);
  if (place) place.list[place.index] = part as UiTreePage | UiTreeWidget;
  return copy;
}

/** A node as a pretty-printed JSON string, two-space indented. */
export function uiTreeJson(node: UiTree | UiTreePage | UiTreeWidget): string {
  return JSON.stringify(node, null, 2);
}

/** A file name for the downloaded JSON, from its title. */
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
