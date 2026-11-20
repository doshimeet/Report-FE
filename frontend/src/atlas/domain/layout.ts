// Pure TypeScript: no React in the domain layer (R-28).
//
// Layout is DERIVED, never destructive. The draft keeps each widget's freeform position only.
// `computeLayout` turns the widgets into where they are drawn for the chosen mode, so switching to
// a report mode never overwrites the freeform positions, and switching back restores them exactly.
//
// ORDER: in the report modes the reading order is the DRAFT ARRAY ORDER (new widgets are appended,
// so they join last). The outline panel reorders that array (R-17). Freeform positions drive
// freeform mode only: dragging a widget on the freeform canvas never changes the report order.
// Hidden widgets stay in the flow (drawn dimmed, R-11), so the page structure stays stable; outputs
// are computed by the caller from the visible widgets only.
//
// PAGE BREAKS: a widget with `pageBreakBefore` closes the current row and page, and starts a new
// page (report modes only: multi honours it, single ignores it, and it has no effect on the first
// widget). The flag belongs to the widget, so it travels with it when the outline reorders, and
// `outputWidgets` carries it over a hidden widget for the PDF.
//
// Packing uses the three existing widget sizes (third, half, full) and invents no rule about which
// column and width combinations are valid: that is an open question in RULES.md (R-39).

import { placeholderSizes, type PageLayoutPreset } from "./page-layout";
import {
  PAGE_WIDTH,
  WIDGET_GAP,
  WIDGET_HEIGHT,
  WIDGET_WIDTH,
  type Point,
  type WidgetModel,
  type WidgetSize,
} from "./widget";

/** Layout mode is view state (R-30). It is never written to the server. */
export const LAYOUT_MODES = ["freeform", "single", "multi"] as const;
export type LayoutMode = (typeof LAYOUT_MODES)[number];

export function isLayoutMode(value: unknown): value is LayoutMode {
  return LAYOUT_MODES.some((mode) => mode === value);
}

// PROPOSED presentation values (R-35): none of these come from FOUNDATIONS or CONTEXT.md.
/** Space between a page's edge and its widgets. */
export const PAGE_PADDING = 32;
/** Header band above the widgets, showing the page title and "n of m". */
export const PAGE_HEADER_HEIGHT = 48;
/** Widget rows on one page in multi-page mode when no page layout preset is active (a preset sets
 *  its own row count). Page frames are always at least this tall, so one empty or short report still
 *  looks like a page. */
export const ROWS_PER_PAGE = 2;
/** Horizontal gap between pages in multi-page mode. */
export const PAGE_GAP = 72;
/** Vertical gap between widget rows. Reuses the widget gap. */
export const ROW_GAP = WIDGET_GAP;

/** Outer width of every page: the 960px content width plus padding on both sides. */
export const PAGE_FRAME_WIDTH = PAGE_WIDTH + 2 * PAGE_PADDING;

export interface PageFrame {
  /** Stable across modes, so a page that exists in both modes keeps its identity. */
  id: string;
  /** Zero-based. */
  index: number;
  origin: Point;
  size: { width: number; height: number };
  /** The widgets on this page, in reading order. */
  widgetIds: string[];
}

/** An empty slot of the active page layout, drawn as a dashed frame. Purely visual: not a widget,
 *  not in the outline, the PDF or any count. */
export interface PlaceholderFrame {
  /** "slot-<k>". */
  id: string;
  size: WidgetSize;
  position: Point;
}

export interface LayoutResult {
  mode: LayoutMode;
  /** Where each widget is drawn, by id. In freeform these are the stored positions. */
  positions: Record<string, Point>;
  /** Empty in freeform. Always at least one page in the report modes, even with no widgets. */
  pages: PageFrame[];
  /** Pages that hold real widgets (at least one in the report modes). Placeholders never change it. */
  pageCount: number;
  widgetCount: number;
  /** Empty slots, in reading order. Empty in freeform, without a preset, or when not requested. */
  placeholders: PlaceholderFrame[];
}

/** Height of a page that holds `rows` widget rows. */
export function pageHeightForRows(rows: number): number {
  const safeRows = Math.max(rows, 1);
  return (
    PAGE_PADDING * 2 +
    PAGE_HEADER_HEIGHT +
    safeRows * WIDGET_HEIGHT +
    (safeRows - 1) * ROW_GAP
  );
}

// Tolerance for floating point when testing whether a widget fits the rest of a row.
const FIT_EPSILON = 0.001;

/** Anything the packer can place: a real widget, or a virtual empty slot. */
interface Packable {
  id: string;
  size: WidgetSize;
  /** Starts a new page (see PAGE BREAKS above). Virtual slots never set it. */
  pageBreakBefore?: boolean;
}

interface PackedRow<T> {
  items: T[];
  /** The row must be the first on a page. */
  startsPage: boolean;
}

/** Pack items (already in reading order) into rows, left to right. An item that does not fit starts a
 *  new row. With `honourBreaks`, an item flagged `pageBreakBefore` (except the very first) closes the
 *  row and its row is marked as starting a page. */
function packRows<T extends Packable>(ordered: T[], honourBreaks: boolean): PackedRow<T>[] {
  const rows: PackedRow<T>[] = [];
  let current: T[] = [];
  let currentStartsPage = false;
  let used = 0;
  ordered.forEach((widget, index) => {
    const breakHere = honourBreaks && index > 0 && widget.pageBreakBefore === true;
    const width = WIDGET_WIDTH[widget.size];
    const needed = current.length === 0 ? width : used + WIDGET_GAP + width;
    if (current.length > 0 && (breakHere || needed > PAGE_WIDTH + FIT_EPSILON)) {
      rows.push({ items: current, startsPage: currentStartsPage });
      current = [];
      used = 0;
    }
    if (current.length === 0) currentStartsPage = breakHere;
    used = current.length === 0 ? width : used + WIDGET_GAP + width;
    current.push(widget);
  });
  if (current.length > 0) rows.push({ items: current, startsPage: currentStartsPage });
  return rows;
}

/** Which page and which row of that page each packed row lands on. Multi: a page holds `rowsPerPage`
 *  rows, and a row that starts a page begins a new one. Single: one page, rows run on. */
function assignPages(
  rows: PackedRow<unknown>[],
  mode: "single" | "multi",
  rowsPerPage: number
): { page: number[]; rowOnPage: number[]; pageCount: number } {
  const page: number[] = [];
  const rowOnPage: number[] = [];
  if (mode === "single") {
    rows.forEach((_, index) => {
      page.push(0);
      rowOnPage.push(index);
    });
    return { page, rowOnPage, pageCount: 1 };
  }
  let current = -1;
  let used = 0;
  for (const row of rows) {
    if (current < 0 || row.startsPage || used >= rowsPerPage) {
      current += 1;
      used = 0;
    }
    page.push(current);
    rowOnPage.push(used);
    used += 1;
  }
  return { page, rowOnPage, pageCount: Math.max(1, current + 1) };
}

/** The widgets an output (the PDF) is made from: the visible ones. A hidden widget's page break is
 *  carried to the next visible widget, so hiding the first widget of a page does not merge the page
 *  into the previous one. Pure. */
export function outputWidgets(widgets: WidgetModel[]): WidgetModel[] {
  const result: WidgetModel[] = [];
  let carry = false;
  for (const widget of widgets) {
    if (widget.hidden) {
      if (widget.pageBreakBefore) carry = true;
      continue;
    }
    if (carry && !widget.pageBreakBefore) result.push({ ...widget, pageBreakBefore: true });
    else result.push(widget);
    carry = false;
  }
  return result;
}

export interface LayoutOptions {
  /** The active page layout preset. Sets the rows per page in the multi-page mode. Null or absent:
   *  2 rows per page, exactly as before. */
  preset?: PageLayoutPreset | null;
  /** Add empty-slot frames after the real widgets (report modes only, needs a preset). They are
   *  purely visual: never part of `pages[].widgetIds`, `positions` or the counts. */
  placeholders?: boolean;
}

export function computeLayout(
  widgets: WidgetModel[],
  mode: LayoutMode,
  options: LayoutOptions = {}
): LayoutResult {
  if (mode === "freeform") {
    const positions: Record<string, Point> = {};
    for (const widget of widgets) positions[widget.id] = widget.position;
    return {
      mode,
      positions,
      pages: [],
      pageCount: 0,
      widgetCount: widgets.length,
      placeholders: [],
    };
  }

  const preset = options.preset ?? null;
  const rowsPerPage = preset ? Math.max(preset.rows.length, 1) : ROWS_PER_PAGE;

  // Virtual items appended after the real widgets, packed by the same packer so they line up.
  const fillers: Packable[] =
    preset && options.placeholders
      ? placeholderSizes(preset, widgets.length).map((size, k) => ({
          id: `slot-${k}`,
          size,
        }))
      : [];
  const fillerIds = new Set(fillers.map((filler) => filler.id));

  const honourBreaks = mode === "multi";
  const realRows = packRows(widgets, honourBreaks);
  const rows =
    fillers.length > 0 ? packRows<Packable>([...widgets, ...fillers], honourBreaks) : realRows;

  const pageMode = mode === "single" ? "single" : "multi";
  const realAssign = assignPages(realRows, pageMode, rowsPerPage);
  const assign = fillers.length > 0 ? assignPages(rows, pageMode, rowsPerPage) : realAssign;
  // The reported count covers real widgets only, so placeholders never change the status.
  const pageCount = realAssign.pageCount;
  const drawnPages = assign.pageCount;
  // The frame keeps its size whatever the preset: a one-row preset leaves room below (accepted).
  const height = pageHeightForRows(
    mode === "single"
      ? Math.max(rows.length, rowsPerPage, ROWS_PER_PAGE)
      : Math.max(rowsPerPage, ROWS_PER_PAGE)
  );

  const pages: PageFrame[] = Array.from({ length: drawnPages }, (_, index) => ({
    id: `page-${index}`,
    index,
    origin: { x: index * (PAGE_FRAME_WIDTH + PAGE_GAP), y: 0 },
    size: { width: PAGE_FRAME_WIDTH, height },
    widgetIds: [],
  }));

  const positions: Record<string, Point> = {};
  const placeholders: PlaceholderFrame[] = [];
  rows.forEach((row, rowIndex) => {
    const page = pages[assign.page[rowIndex]];
    const y =
      page.origin.y +
      PAGE_PADDING +
      PAGE_HEADER_HEIGHT +
      assign.rowOnPage[rowIndex] * (WIDGET_HEIGHT + ROW_GAP);
    let x = page.origin.x + PAGE_PADDING;
    for (const item of row.items) {
      if (fillerIds.has(item.id)) {
        placeholders.push({ id: item.id, size: item.size, position: { x, y } });
      } else {
        positions[item.id] = { x, y };
        page.widgetIds.push(item.id);
      }
      x += WIDGET_WIDTH[item.size] + WIDGET_GAP;
    }
  });

  return { mode, positions, pages, pageCount, widgetCount: widgets.length, placeholders };
}
