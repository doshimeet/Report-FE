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
// Owner request 2026-12-24: every node has an `id` that says nothing about its place, and `type` in place of
// `kind`. The report, the widgets, their elements and series have theirs from the API. Those of the pages and
// the rows are worked out in place-ids.ts.
// Owner request 2026-12-24: the JSON is all another product needs to show the report. It carries the settings of
// the application (app-settings.ts), and each page its own address in it (page-paths.ts).

import type { SettledSettings } from "./app-settings";
import type { PagePaths } from "./page-paths";
import type { SettledPlaces } from "./place-ids";
import { seriesName } from "./element-look";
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

/** The JSON is a Data Workbench product: settings, pages, widgets, data and calculations in one file (owner request
 *  2026-12-24). It was called ui-tree/5 before. Raise the second number when something is added, and the first when a
 *  reader of the older format could no longer read it. The report's own revision is `version`. */
export const UI_TREE_SCHEMA = "dataworkbench.product/1.0";

export interface UiTreeWidget {
  id: string;
  entity_type: "widget";
  /** The catalogue widget this one is made from, for example "bar-chart". */
  widget_id: string;
  /** This widget in this report, for example "bar-chart-01". */
  widget_instance_id: string;
  type: WidgetContent["type"];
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
  id: string;
  entity_type: "section";
  /** One-based, in reading order. */
  index: number;
  title: string;
  widgets: UiTreeWidget[];
}

export interface UiTreePage {
  id: string;
  entity_type: "page";
  /** One-based. */
  index: number;
  /** Its address in the application, relative to where the application is: "/gdp-per-capita". */
  path: string;
  title: string;
  sections: UiTreeSection[];
}

export interface UiTreeRoute {
  id: string;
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
  id: string;
  entity_type: "product";
  version: number;
  status: UiTreeVersion["status"];
  /** The person's request, in their own words. */
  query: string;
  title: string;
  layout_mode: LayoutMode;
  orientation: string;
  /** The settings of the application, with every default filled in. */
  settings: SettledSettings;
  counts: { routes: number; pages: number; sections: number; widgets: number };
  routes: UiTreeRoute[];
}

export interface UiTreeLabels {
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
  switch (content.type) {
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
      return held.series.map((s) => seriesName(held.look, s.name));
    }
    default:
      return null;
  }
}

function widgetNode(placed: Placed, origin: { x: number; y: number }): UiTreeWidget {
  const w = placed.widget;
  return {
    id: w.id,
    entity_type: "widget",
    widget_id: WIDGET_TYPE_IDS[w.content.type],
    // Widgets of the API are not numbered here: they keep the id the API gave them.
    widget_instance_id: w.instanceId ?? w.id,
    type: w.content.type,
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
  ids: SettledPlaces["pages"][number],
  index: number,
  path: string,
  title: string,
  placed: Placed[],
  origin: { x: number; y: number },
  labels: UiTreeLabels
): UiTreePage {
  const sections = groupRows(placed).map((row, i) => ({
    id: ids.sections[i],
    entity_type: "section" as const,
    index: i + 1,
    title: labels.row(i + 1),
    widgets: row.map((p) => widgetNode(p, origin)),
  }));
  return { id: ids.id, entity_type: "page", index, path, title, sections };
}

/** The widgets the layout has a place for, by page. The freeform canvas is one page. */
function placedPages(widgets: WidgetModel[], layout: LayoutResult): Placed[][] {
  const byId = new Map(widgets.map((w) => [w.id, w]));
  const place = (id: string): Placed[] => {
    const widget = byId.get(id);
    const at = layout.positions[id];
    if (!widget || !at) return [];
    return [{ widget, x: at.x, y: at.y, width: widgetWidth(widget), height: widgetHeight(widget) }];
  };
  if (layout.mode === "freeform") return widgets.length ? [widgets.flatMap((w) => place(w.id))] : [];
  return layout.pages.map((page) => page.widgetIds.flatMap(place));
}

/** The widget IDs of each section of each page, as the tree has them. */
export function sectionsByPage(widgets: WidgetModel[], layout: LayoutResult): string[][][] {
  return placedPages(widgets, layout).map((placed) => groupRows(placed).map((row) => row.map((p) => p.widget.id)));
}

export function buildUiTree({
  rootId,
  query,
  version,
  settings,
  reportTitle,
  widgets,
  layout,
  places,
  paths,
  labels,
}: {
  rootId: string;
  query: string;
  version: UiTreeVersion;
  settings: SettledSettings;
  reportTitle: string;
  /** Every widget in the draft, hidden ones included: they are on the canvas, drawn dimmed. */
  widgets: WidgetModel[];
  /** The layout the canvas draws for those widgets. */
  layout: LayoutResult;
  /** The IDs of the pages and the sections, settled for this layout. */
  places: SettledPlaces["pages"];
  paths: PagePaths;
  labels: UiTreeLabels;
}): UiTree {
  const pages: UiTreePage[] = placedPages(widgets, layout).map((placed, at) =>
    layout.mode === "freeform"
      ? pageNode(places[at], 1, paths[places[at].id], labels.canvas, placed, { x: 0, y: 0 }, labels)
      : pageNode(places[at], at + 1, paths[places[at].id], labels.page(at + 1), placed, contentOrigin(layout.pages[at].origin), labels)
  );

  const sections = pages.reduce((n, p) => n + p.sections.length, 0);
  const placedWidgets = pages.reduce((n, p) => n + p.sections.reduce((m, s) => m + s.widgets.length, 0), 0);
  return {
    schema: UI_TREE_SCHEMA,
    id: rootId,
    entity_type: "product",
    version: version.number,
    status: version.status,
    query: query.trim(),
    title: reportTitle.trim() || labels.untitledReport,
    layout_mode: layout.mode,
    orientation: layout.orientation,
    settings,
    counts: { routes: 1, pages: pages.length, sections, widgets: placedWidgets },
    routes: [
      {
        id: `rte_${rootId.replace(/^[a-z]+_/, "")}`,
        entity_type: "route",
        // The application itself: the product that shows it decides where it lives.
        path: "/",
        title: reportTitle.trim() || labels.untitledReport,
        pages,
      },
    ],
  };
}

/** The part of the report Dev mode shows: the page or the widget selected on the canvas. */
export type UiTreeScope = { type: "page"; pageId: string } | { type: "widget"; instanceId: string };

/** What Dev mode can show: the whole product, or one page or widget of it (owner request 2026-12-24). */
export type UiTreeLevel = "product" | "page" | "widget";

/** The page a widget is on, or null when the widget is not in the tree. */
export function pageIdOf(tree: UiTree, instanceId: string): string | null {
  for (const { pages } of tree.routes) {
    const page = pages.find(({ sections }) => sections.some(({ widgets }) => widgets.some((widget) => widget.widget_instance_id === instanceId)));
    if (page) return page.id;
  }
  return null;
}

/** Where the scope sits in a tree: the list that holds it and its place there. Null when it is not there.
 *  Read by entity, so it works on the parsed JSON of a tree too. */
function placeOf(tree: Pick<UiTree, "routes">, scope: UiTreeScope): { list: (UiTreePage | UiTreeWidget)[]; index: number } | null {
  for (const { pages } of tree.routes) {
    if (scope.type === "page") {
      const index = pages.findIndex((page) => page.id === scope.pageId);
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
