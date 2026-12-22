// Pure TypeScript: no React in the domain layer (R-28).

import type { WidgetSections } from "./widget-sections";
import type { ApiType, ApiWidget, Mark } from "@/development-dataworkbench/services";

import type { TextBlock } from "./rich-text";
import type { WidgetAnatomy } from "./widget-anatomy";

// The last four are the types of the API. They are made there, not in the browser.
// "line", "area", "stat", "stats", "datatable" and "map" are sample-data kinds like bar and pie (no API type
// yet). "map" is a country tile map: each row's label is an ISO3 (or ISO2) economy code.
export const WIDGET_KINDS = [
  "text",
  "richtext",
  "image",
  "bar",
  "line",
  "area",
  "scatter",
  "pie",
  "stat",
  "stats",
  "datatable",
  "map",
  "narrative",
  "kpi",
  "chart",
  "table",
  "live-map",
  "live-image",
  "live-combined",
] as const;
export type WidgetKind = (typeof WIDGET_KINDS)[number];

/** The kind on the canvas of each widget type of the API. Its map and image have kinds of their own,
 *  since "map" and "image" are the sample widgets. */
export const LIVE_KIND_OF = {
  narrative: "narrative",
  kpi: "kpi",
  chart: "chart",
  table: "table",
  map: "live-map",
  image: "live-image",
  combined: "live-combined",
} as const satisfies Record<ApiType, WidgetKind>;
export type LiveKind = (typeof LIVE_KIND_OF)[ApiType];
export const LIVE_KINDS: readonly LiveKind[] = Object.values(LIVE_KIND_OF);

export function isLiveKind(kind: string): kind is LiveKind {
  return (LIVE_KINDS as readonly string[]).includes(kind);
}

/** The API's widget type of a kind on the canvas. */
export function apiTypeOf(kind: LiveKind): ApiType {
  return (Object.keys(LIVE_KIND_OF) as ApiType[]).find((type) => LIVE_KIND_OF[type] === kind) ?? "narrative";
}

/** Widgets are a third, half or the full width of a page (R-17). */
export const WIDGET_SIZES = ["third", "half", "full"] as const;
export type WidgetSize = (typeof WIDGET_SIZES)[number];

export interface Point {
  x: number;
  y: number;
}

/** How a picture sits in its widget: whole (letterboxed) or filling the box (cropped). */
export type ImageFit = "contain" | "cover";

export interface CategoryDatum {
  label: string;
  value: number;
  /** With the API on: the claim behind the value, its text as the API shows it, and its verdict. */
  mark?: Mark;
  /** With the API on: the unit of a key figure, such as "%". */
  unit?: string;
}

export interface ScatterDatum {
  label: string;
  x: number;
  y: number;
  mark?: Mark;
}

/** One line or set of bars of a chart with several, such as one economy. */
export interface NamedSeries {
  name: string;
  data: CategoryDatum[];
}

export type WidgetContent =
  | { kind: "text"; body: string }
  /** Text in sections, each with its own type and formatting (see rich-text.ts). */
  | { kind: "richtext"; blocks: TextBlock[] }
  /** A picture the person uploads (owner request 2026-12-13). `src` is a data URL made in the
   *  browser from the file, resized (see image-file.ts); empty until one is chosen. `alt` is its
   *  text alternative (R-01); empty means decorative. */
  | { kind: "image"; src: string; alt: string; fit: ImageFit }
  /** `series`, when there are several (one per economy), is drawn instead of `data`. */
  | { kind: "bar"; data: CategoryDatum[]; series?: NamedSeries[] }
  | { kind: "scatter"; data: ScatterDatum[] }
  | { kind: "pie"; data: CategoryDatum[] }
  | { kind: "line"; data: CategoryDatum[]; series?: NamedSeries[] }
  | { kind: "area"; data: CategoryDatum[]; series?: NamedSeries[] }
  /** A key figure: the first row is the figure, its label the period. */
  /** caption: what the figure is of, when the period alone does not say it ("Kenya, 2025"). */
  | { kind: "stat"; data: CategoryDatum[]; caption?: string }
  // A stats card: up to four key figures side by side, one per row (owner request 2026-12-09).
  | { kind: "stats"; data: CategoryDatum[] }
  | { kind: "datatable"; data: CategoryDatum[] }
  /** A country tile map: label is an economy code (ISO3 or ISO2), value its figure. */
  | { kind: "map"; data: CategoryDatum[] }
  | { kind: LiveKind; api: ApiWidget };

export interface WidgetModel {
  id: string;
  /** Its readable id in this report, for example "bar-chart-01" (reviewer feedback 2026-12-12). The
   *  draft store sets it once; changing the visual or the order never changes it. */
  instanceId?: string;
  position: Point;
  size: WidgetSize;
  title: string;
  description: string;
  /** The source's recommended citation, shown as given (R-10). */
  citation: string;
  content: WidgetContent;
  /** True while the content is sample data (R-37). */
  isSample: boolean;
  /** Drawn dimmed, stays selectable, excluded from outputs (R-11). A layout flag: toggling it never
   *  creates a widget version and never touches content (R-14). */
  hidden: boolean;
  /** Layout flag: this widget starts a new page in the multi-page report and the PDF (set by a page
   *  template). No effect on the first widget or in the single-page mode. It belongs to the widget,
   *  so it moves with it when the outline reorders. Never creates a version (R-14). */
  pageBreakBefore?: boolean;
  /** Layout flag: this widget starts a new row. Set when it was made so narrow that it would fit on
   *  the row above, so a resize never moves it there (owner request 2026-12-12). Cleared when the
   *  person moves the widget. Never creates a version (R-14). */
  rowBreakBefore?: boolean;
  /** True while the widget is only a proposed place in the structure: its title, kind and size are
   *  set, but no data has been fetched yet, so it shows a "no data yet" state. Cleared when a
   *  generation run finishes the widget. Absent or false for a widget that has its content. */
  proposed?: boolean;
  /** Custom width and height in canvas units. They override the preset `size` (third, half, full)
   *  and the default height, and are absent for a widget at its preset size. Picking a preset in
   *  the Size control clears them. A layout change, never a widget version (R-14). */
  width?: number;
  height?: number;
  /** The widget anatomy (design section 6.3): version, authorship, who created and verified it,
   *  freshness, classification, quality, tags and analytics. See widget-anatomy.ts. The draft store
   *  sets it on every widget it receives; it is absent only on fixtures and data saved before it
   *  existed, which `anatomyOf` reads safely. */
  anatomy?: WidgetAnatomy;
  /** The order, removal and formatting of the widget's sections (title, description, content,
   *  source): see widget-sections.ts. Presentation only, never the data. Absent: the defaults. */
  sections?: WidgetSections;
  /** The page template it was added with, by id (owner request 2026-12-17). Absent when it was added
   *  on its own. */
  template?: string;
}

/** The fields a user can edit from the properties panel. */
export type WidgetPatch = Partial<
  Pick<WidgetModel, "title" | "description" | "citation" | "size" | "content" | "proposed" | "width" | "height" | "pageBreakBefore" | "rowBreakBefore" | "anatomy" | "sections">
>;

/** What a registry entry supplies when a widget is created. */
export type WidgetDraft = Pick<
  WidgetModel,
  "title" | "description" | "citation" | "content" | "isSample" | "hidden"
>;

// PROPOSED presentation values (R-35): not from FOUNDATIONS. A page is 960 wide with 24 gaps, so
// three thirds, two halves or one full widget fit a row.
export const PAGE_WIDTH = 960;
export const WIDGET_GAP = 24;
export const WIDGET_WIDTH: Record<WidgetSize, number> = {
  third: (PAGE_WIDTH - 2 * WIDGET_GAP) / 3,
  half: (PAGE_WIDTH - WIDGET_GAP) / 2,
  full: PAGE_WIDTH,
};
export const WIDGET_HEIGHT = 380;

// PROPOSED limits for a custom size (R-35). The widest is a full page row. The tallest is the content
// height of the tallest page, a portrait one: three default rows and the gaps between them (owner request
// 2026-12-20: a widget can be pulled to the full height of its page). On a page the bottom of the page
// limits it (layout.resizeLimits). The smallest is the third width and 240 high.
export const MIN_WIDGET_WIDTH = WIDGET_WIDTH.third;
export const MAX_WIDGET_WIDTH = PAGE_WIDTH;
export const MIN_WIDGET_HEIGHT = 240;
export const MAX_WIDGET_HEIGHT = 3 * WIDGET_HEIGHT + 2 * WIDGET_GAP;
/** A dragged edge within this many units of a preset width (or the default height) snaps to it. */
const SNAP_DISTANCE = 8;

/** The width a widget is drawn at: its custom width, else its preset. */
export function widgetWidth(widget: Pick<WidgetModel, "size" | "width">): number {
  return widget.width ?? WIDGET_WIDTH[widget.size];
}

/** The height a widget is drawn at: its custom height, else the default. */
export function widgetHeight(widget: Pick<WidgetModel, "height">): number {
  return widget.height ?? WIDGET_HEIGHT;
}

/** A single element: the text, figure, chart or picture alone, with no card and no title (owner request
 *  2026-12-20). Only a widget of several elements has those. */
export function isElement(kind: WidgetKind): boolean {
  return kind !== "live-combined";
}

/** How many rows a stats card shows; the rest are in its table view (Change visual). */
export const STATS_SHOWN = 4;

/** The height an element starts at, so it takes less room than a widget. PROPOSED (R-35). */
const ELEMENT_HEIGHT: Partial<Record<WidgetKind, number>> = {
  text: 96,
  narrative: 120,
  richtext: 160,
  stat: 96,
  stats: 130,
  kpi: 110,
  datatable: 240,
  table: 240,
  map: 320,
  "live-map": 320,
  image: 220,
  "live-image": 220,
};
export function startHeight(kind: WidgetKind): number {
  return isElement(kind) ? (ELEMENT_HEIGHT[kind] ?? 260) : WIDGET_HEIGHT;
}

/** A text or a figure, whose box is always as high as what is in it. Its width is the person's choice. */
export function fitsContent({ content }: Pick<WidgetModel, "content">): boolean {
  return ["text", "narrative", "stat", "stats", "kpi"].includes(content.kind);
}

/** The lowest a widget can be made. PROPOSED (R-35). */
export function minWidgetHeight(widget: Pick<WidgetModel, "content">): number {
  if (!isElement(widget.content.kind)) return MIN_WIDGET_HEIGHT;
  return fitsContent(widget) ? 24 : 120;
}

// PROPOSED (R-35): a widget added with a button instead of dropped lands in the left column,
// below the lowest existing widget, so it never covers another one.
export const ADD_ORIGIN: Point = { x: 40, y: 40 };

/** The first free y below every existing widget (the Add button, page templates and In depth). */
export function lowestFreeY(widgets: WidgetModel[]): number {
  return widgets.reduce(
    (edge, w) => Math.max(edge, w.position.y + widgetHeight(w) + WIDGET_GAP),
    ADD_ORIGIN.y
  );
}

function nearestSize(width: number): WidgetSize {
  let best: WidgetSize = WIDGET_SIZES[0];
  for (const size of WIDGET_SIZES) {
    if (Math.abs(WIDGET_WIDTH[size] - width) < Math.abs(WIDGET_WIDTH[best] - width)) best = size;
  }
  return best;
}

/** Clamps to the limits and snaps near a preset. Used for the live preview while dragging. */
export function snapDimensions(width: number, height: number, lowest = MIN_WIDGET_HEIGHT): { width: number; height: number } {
  let w = Math.min(MAX_WIDGET_WIDTH, Math.max(MIN_WIDGET_WIDTH, Math.round(width)));
  let h = Math.min(MAX_WIDGET_HEIGHT, Math.max(lowest, Math.round(height)));
  for (const size of WIDGET_SIZES) {
    if (Math.abs(WIDGET_WIDTH[size] - w) <= SNAP_DISTANCE) w = WIDGET_WIDTH[size];
  }
  if (Math.abs(WIDGET_HEIGHT - h) <= SNAP_DISTANCE) h = WIDGET_HEIGHT;
  return { width: w, height: h };
}

/** The patch that gives a widget these dimensions. `size` follows the nearest preset (so page
 *  layouts and slots keep working), and `width` and `height` are stored only when they differ from
 *  that preset and the default height. */
export function dimensionsPatch(width: number, height: number, lowest = MIN_WIDGET_HEIGHT): WidgetPatch {
  const snapped = snapDimensions(width, height, lowest);
  const size = nearestSize(snapped.width);
  return {
    size,
    width: snapped.width === WIDGET_WIDTH[size] ? undefined : snapped.width,
    height: snapped.height === WIDGET_HEIGHT ? undefined : snapped.height,
  };
}

/** The kinds whose content is a list of label and value rows (one shared data editor). */
export const CATEGORY_KINDS = [
  "bar",
  "pie",
  "line",
  "area",
  "stat",
  "stats",
  "datatable",
  "map",
] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

/** The look of a widget card on the canvas, chosen from its type alone (owner requests 2026-12-09:
 *  automatic, no override; then "the colour combination of the stats card for every widget"). Every
 *  card is white; "inset" puts the content on a pale blue panel with navy figures and series, the
 *  same pairing as the stats card's tiles. The stats card and the table draw their own pale blue
 *  (tiles, header row), so they stay "plain". The print copy ignores it: the PDF stays white. */
export type CardTone = "plain" | "inset";

export function cardToneFor(kind: WidgetKind): CardTone {
  switch (kind) {
    case "stats":
    case "datatable":
    case "table":
    case "image":
      return "plain";
    default:
      return "inset";
  }
}

/** The soft background family of a widget card on the canvas, the same five hues as the template
 *  gallery tiles. The print copy ignores it. */
export type WidgetHue = "sky" | "lilac" | "peach" | "mint" | "rose";

/** Every widget on the canvas takes the text widget's pale blue (owner request 2026-12-14). Until then
 *  each type family had its own hue: charts lilac, maps and pictures rose, figures peach, tables mint. */
export const WIDGET_HUE: WidgetHue = "sky";

export function isCategoryKind(kind: WidgetKind): kind is CategoryKind {
  return CATEGORY_KINDS.some((k) => k === kind);
}

/** The patch for an exact size, with no snapping (used when a row is re-fitted, where a snap of a
 *  few units would push the row over the page width). `size` follows the nearest preset. */
export function exactSizePatch(width: number, height: number, lowest = MIN_WIDGET_HEIGHT): WidgetPatch {
  const w = Math.min(MAX_WIDGET_WIDTH, Math.max(MIN_WIDGET_WIDTH, width));
  const h = Math.min(MAX_WIDGET_HEIGHT, Math.max(lowest, Math.round(height)));
  const size = nearestSize(w);
  return {
    size,
    width: Math.abs(w - WIDGET_WIDTH[size]) < 0.5 ? undefined : w,
    height: h === WIDGET_HEIGHT ? undefined : h,
  };
}

export function isWidgetKind(value: unknown): value is WidgetKind {
  return WIDGET_KINDS.some((kind) => kind === value);
}

export function isWidgetSize(value: unknown): value is WidgetSize {
  return WIDGET_SIZES.some((size) => size === value);
}

export function createWidgetId(): string {
  return crypto.randomUUID();
}

/** The readable id of each catalogue widget, as the report JSON names it (`widget_id`). */
export const WIDGET_TYPE_IDS: Record<WidgetKind, string> = {
  text: "text-block",
  richtext: "rich-text",
  image: "image",
  bar: "bar-chart",
  line: "line-chart",
  area: "area-chart",
  scatter: "scatter-chart",
  pie: "pie-chart",
  stat: "key-figure",
  stats: "key-figures",
  datatable: "data-table",
  map: "country-map",
  narrative: "narrative",
  kpi: "kpi",
  chart: "chart",
  table: "table",
  "live-map": "map",
  "live-image": "picture",
  "live-combined": "combined",
};

/** Gives each widget without one its readable id: its catalogue id and the next number of that
 *  kind. `taken` are the other widgets of the report, so a number is never used twice. */
export function withInstanceIds(
  widgets: WidgetModel[],
  taken: readonly WidgetModel[] = []
): WidgetModel[] {
  const highest = new Map<string, number>();
  for (const { instanceId } of [...taken, ...widgets]) {
    const match = instanceId?.match(/^(.+)-(\d+)$/);
    if (match) highest.set(match[1], Math.max(highest.get(match[1]) ?? 0, Number(match[2])));
  }
  return widgets.map((widget) => {
    if (widget.instanceId) return widget;
    const type = WIDGET_TYPE_IDS[widget.content.kind];
    const next = (highest.get(type) ?? 0) + 1;
    highest.set(type, next);
    return { ...widget, instanceId: `${type}-${String(next).padStart(2, "0")}` };
  });
}

/** A data widget with no rows at all, so there is nothing to draw. */
export function hasNoData(content: WidgetContent): boolean {
  return "data" in content && content.data.length === 0;
}
