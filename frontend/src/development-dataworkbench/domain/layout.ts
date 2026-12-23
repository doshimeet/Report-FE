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
// FILLING (owner request 2026-12-12): in the multi-page report the widgets fill a page before the next
// one starts. A page holds as many rows as its height takes, so a widget that becomes smaller lets the
// next page's widgets move up. Only a page break keeps a page apart.
//
// Packing uses the three existing widget sizes (third, half, full) and invents no rule about which
// column and width combinations are valid: that is an open question in RULES.md (R-39).

import { sectionOf } from "./report-sections";
import { placeholderSizes, type PageLayoutPreset } from "./page-layout";
import {
  MAX_WIDGET_HEIGHT,
  MAX_WIDGET_WIDTH,
  MIN_WIDGET_HEIGHT,
  MIN_WIDGET_WIDTH,
  PAGE_WIDTH,
  WIDGET_GAP,
  WIDGET_HEIGHT,
  WIDGET_WIDTH,
  dimensionsPatch,
  exactSizePatch,
  fitsContent,
  isElement,
  minWidgetHeight,
  snapDimensions,
  widgetHeight,
  widgetWidth,
  type Point,
  type WidgetModel,
  type WidgetPatch,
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
/** Horizontal gap between pages in multi-page mode. */
export const PAGE_GAP = 72;
/** Vertical gap between widget rows. Reuses the widget gap. */
export const ROW_GAP = WIDGET_GAP;

/** How a page is turned. Horizontal ("landscape") is the wide page; vertical ("portrait") is a taller
 *  page of the same width. The width stays 1024, so the thirds, halves and full widths still fit. */
export const PAGE_ORIENTATIONS = ["landscape", "portrait"] as const;
export type PageOrientation = (typeof PAGE_ORIENTATIONS)[number];

export function isPageOrientation(value: unknown): value is PageOrientation {
  return PAGE_ORIENTATIONS.some((orientation) => orientation === value);
}

/** Default widget rows on one page: two when horizontal, three when vertical (a 1024 by 1300 page,
 *  close to a letter sheet). PROPOSED (R-35). */
export function rowsForOrientation(orientation: PageOrientation = "landscape"): number {
  return orientation === "portrait" ? 3 : 2;
}

/** Height of a page's widget area. */
export function pageContentHeight(orientation: PageOrientation = "landscape"): number {
  const rows = rowsForOrientation(orientation);
  return rows * WIDGET_HEIGHT + (rows - 1) * ROW_GAP;
}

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
  orientation: PageOrientation;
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

// Tolerance for floating point when testing whether a widget fits the rest of a row.
const FIT_EPSILON = 0.001;

/** Anything the packer can place: a real widget, or a virtual empty slot. */
interface Packable {
  id: string;
  size: WidgetSize;
  /** Custom dimensions, when the widget has them (see `widgetWidth`). Virtual slots never do. */
  width?: number;
  height?: number;
  /** Starts a new page (see PAGE BREAKS above). Virtual slots never set it. */
  pageBreakBefore?: boolean;
  /** Starts a new row (see `WidgetModel.rowBreakBefore`). */
  rowBreakBefore?: boolean;
}

interface PackedRow<T> {
  items: T[];
  /** The tallest item: the row is this high. */
  height: number;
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
  const close = () => {
    rows.push({
      items: current,
      height: Math.max(...current.map((item) => widgetHeight(item))),
      startsPage: currentStartsPage,
    });
  };
  ordered.forEach((widget, index) => {
    const breakHere = honourBreaks && index > 0 && widget.pageBreakBefore === true;
    const width = widgetWidth(widget);
    const needed = current.length === 0 ? width : used + WIDGET_GAP + width;
    if (current.length > 0 && (breakHere || widget.rowBreakBefore === true || needed > PAGE_WIDTH + FIT_EPSILON)) {
      close();
      current = [];
      used = 0;
    }
    if (current.length === 0) currentStartsPage = breakHere;
    used = current.length === 0 ? width : used + WIDGET_GAP + width;
    current.push(widget);
  });
  if (current.length > 0) close();
  return rows;
}

/** Which page each packed row lands on, and how far down the page it starts (from the top of the
 *  widget area). Multi: a page is filled up to its height (`capacity`), and a row that starts a page
 *  begins a new one. Single: one page, rows run on. */
function assignPages(
  rows: PackedRow<unknown>[],
  mode: "single" | "multi",
  capacity: number
): { page: number[]; offset: number[]; pageCount: number; contentHeight: number } {
  const page: number[] = [];
  const offset: number[] = [];
  if (mode === "single") {
    let y = 0;
    for (const row of rows) {
      page.push(0);
      offset.push(y);
      y += row.height + ROW_GAP;
    }
    return { page, offset, pageCount: 1, contentHeight: Math.max(0, y - ROW_GAP) };
  }
  let current = -1;
  let used = 0;
  let usedHeight = 0;
  for (const row of rows) {
    const nextHeight = used === 0 ? row.height : usedHeight + ROW_GAP + row.height;
    if (current < 0 || row.startsPage || nextHeight > capacity + FIT_EPSILON) {
      current += 1;
      used = 0;
      usedHeight = 0;
    }
    page.push(current);
    offset.push(used === 0 ? 0 : usedHeight + ROW_GAP);
    usedHeight = used === 0 ? row.height : usedHeight + ROW_GAP + row.height;
    used += 1;
  }
  return { page, offset, pageCount: Math.max(1, current + 1), contentHeight: capacity };
}

/** One widget's change after a resize. */
export interface ResizeChange {
  id: string;
  patch: WidgetPatch;
}

/** The side a resize handle pulls: the right edge, or the left edge in a report mode. */
export type ResizeEdge = "e" | "w";

type ReportLayout = Pick<LayoutResult, "mode" | "orientation" | "positions" | "pages">;

/** How far a widget's edge can be pulled from where the widget is, in a report mode: never past the
 *  page (owner request 2026-12-12). The left edge also stops where the widgets before it on the row
 *  would get narrower than the smallest width, and is null when there is none, so there is nothing to
 *  pull. Freeform has no page: only the size limits hold. Pure. */
export function resizeLimits(
  widgets: WidgetModel[],
  layout: ReportLayout,
  id: string,
  edge: ResizeEdge
): { width: number; height: number } | null {
  const free = { width: MAX_WIDGET_WIDTH, height: MAX_WIDGET_HEIGHT };
  if (layout.mode === "freeform") return edge === "w" ? null : free;
  const at = layout.positions[id];
  const frame = layout.pages.find((page) => page.widgetIds.includes(id));
  const widget = widgets.find((w) => w.id === id);
  if (!at || !frame || !widget) return edge === "w" ? null : free;
  const x = at.x - frame.origin.x - PAGE_PADDING;
  const y = at.y - frame.origin.y - PAGE_PADDING - PAGE_HEADER_HEIGHT;
  const height =
    layout.mode === "multi"
      ? Math.max(widgetHeight(widget), Math.min(MAX_WIDGET_HEIGHT, pageContentHeight(layout.orientation) - y))
      : MAX_WIDGET_HEIGHT;
  if (edge === "e") return { width: PAGE_WIDTH - x, height };
  const before = frame.widgetIds.filter((other) => {
    const place = layout.positions[other];
    return place.y === at.y && place.x < at.x;
  }).length;
  if (before === 0) return null;
  return { width: x + widgetWidth(widget) - before * (MIN_WIDGET_WIDTH + WIDGET_GAP), height };
}

/** Shares `width` between widgets, in whole units, with the rounding remainder on the last one. */
function shareWidth(width: number, count: number): number[] {
  const each = Math.floor((width - (count - 1) * WIDGET_GAP) / count);
  return Array.from({ length: count }, (_, index) =>
    index === count - 1 ? width - (each + WIDGET_GAP) * (count - 1) : each
  );
}

/** Resizing a widget in a report mode resizes the widgets around it (owner request 2026-12-12), and
 *  the widget itself stays where it is:
 *  - across: the widgets on the side of the pulled edge share the width that is left (all the others
 *    of the row when there is no edge, as from the Size control). One that would get narrower than the
 *    smallest width moves to the next row and keeps its size. With none on that side, the next widget
 *    moves up beside the resized one when there is room for it;
 *  - down: the rest of the row takes the same height. The rows below keep their size: those that no
 *    longer fit the page go to the next one (owner request 2026-12-20, see `carryOver`).
 *  The first change is always the resized widget itself. Pure. A layout change, never a version (R-14). */
export function reflowResize(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation">,
  id: string,
  width: number,
  height: number,
  edge?: ResizeEdge
): ResizeChange[] {
  // The light snap never takes it past the size asked for: that is the edge of the page at most.
  const target = widgets.find((widget) => widget.id === id);
  const lowest = target ? minWidgetHeight(target) : MIN_WIDGET_HEIGHT;
  const snapped = snapDimensions(width, height, lowest);
  const own =
    snapped.width > width || snapped.height > height
      ? exactSizePatch(width, height, lowest)
      : dimensionsPatch(width, height, lowest);
  const changes: ResizeChange[] = [{ id, patch: own }];
  if (!target || layout.mode === "freeform") return changes;

  const newWidth = own.width ?? WIDGET_WIDTH[own.size ?? target.size];
  const newHeight = own.height ?? WIDGET_HEIGHT;
  const multi = layout.mode === "multi";
  const rows = packRows(widgets, multi);
  const rowIndex = rows.findIndex((row) => row.items.some((item) => item.id === id));
  if (rowIndex < 0) return changes;
  const row = rows[rowIndex].items;
  const place = row.findIndex((item) => item.id === id);
  // Widgets on one row take one height. An element keeps its own, so a chart never takes that of the text beside it.
  const rowHeight = (item: WidgetModel) =>
    isElement(target.content.kind) || isElement(item.content.kind) ? widgetHeight(item) : newHeight;
  const set = (item: WidgetModel, w: number, h: number) => {
    if (Math.abs(w - widgetWidth(item)) < 0.5 && h === widgetHeight(item)) return;
    changes.push({ id: item.id, patch: exactSizePatch(w, h, minWidgetHeight(item)) });
  };

  // The widgets that make room, the ones that keep their width, and the width they all share.
  const mates = row.filter((_, index) => (edge === "w" ? index < place : edge === "e" ? index > place : index !== place));
  const fixed = row.filter((item, index) => index !== place && !mates.includes(item));
  const widthOf = (items: WidgetModel[]) => items.reduce((sum, item) => sum + widgetWidth(item) + WIDGET_GAP, 0);
  // Pulled from the left, the right edge stays where it is, even on a row that is not full.
  const region =
    edge === "w" ? widthOf(mates) + widgetWidth(target) : PAGE_WIDTH - widthOf(fixed);
  const room = region - newWidth - WIDGET_GAP;
  let sharing = mates;
  let nextRow = rowIndex + 1;

  if (newWidth === widgetWidth(target)) {
    for (const item of mates) set(item, widgetWidth(item), rowHeight(item));
  } else {
    while (sharing.length > 0 && Math.min(...shareWidth(room, sharing.length)) < MIN_WIDGET_WIDTH - FIT_EPSILON) {
      sharing = sharing.slice(0, -1);
    }
    let leftBehind: WidgetModel[] = [];
    if (mates.length === 0 && edge !== "w" && newWidth < widgetWidth(target) && room >= MIN_WIDGET_WIDTH) {
      const next = rows[nextRow]?.items ?? [];
      if (next[0] && !(multi && next[0].pageBreakBefore) && !next[0].rowBreakBefore) {
        sharing = [next[0]];
        leftBehind = next.slice(1);
        if (leftBehind.length === 0) nextRow += 1;
      }
    }
    shareWidth(room, sharing.length).forEach((share, index) => set(sharing[index], share, rowHeight(sharing[index])));
    // The widgets left on the row it came from fill that row again.
    shareWidth(PAGE_WIDTH, leftBehind.length).forEach((share, index) =>
      set(leftBehind[index], share, widgetHeight(leftBehind[index]))
    );
  }
  for (const item of fixed) set(item, widgetWidth(item), rowHeight(item));

  // The row's first widget, now narrower, could fit at the end of the row above: it stays on its own
  // row. Only the resized widget itself may go to the page before, which is filled first.
  const { page } = assignPages(rows, multi ? "multi" : "single", pageContentHeight(layout.orientation));
  const above = rows[rowIndex - 1];
  const firstChange = changes.find((change) => change.id === row[0].id);
  if (
    firstChange &&
    above &&
    (place > 0 || page[rowIndex - 1] === page[rowIndex]) &&
    widthOf(above.items) + widgetWidth({ ...row[0], ...firstChange.patch }) <= PAGE_WIDTH + FIT_EPSILON
  ) {
    firstChange.patch = { ...firstChange.patch, rowBreakBefore: true };
  }

  return changes;
}

/** The sections around the widgets, such as a conclusion, stay on pages of their own (owner request 2026-12-22). */
const keptApart = (one: WidgetModel, other: WidgetModel) => (sectionOf(one) === null) !== (sectionOf(other) === null);

/** After a resize in the multi-page report, the widgets of the next page move up while there is room
 *  (owner request 2026-12-12). Plain flowing does most of it; this covers the two cases it cannot: a
 *  page break in the way, which then passes to the widget after it, and a row a little higher than the
 *  room, which gets lower to fit. Returns the widgets unchanged when nothing moves. Pure. */
export function fillPages(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation">,
  fromId: string
): WidgetModel[] {
  if (layout.mode !== "multi") return widgets;
  const capacity = pageContentHeight(layout.orientation);
  let current = widgets;
  // One row moves at most per turn, so this ends; the cap is a guard only.
  for (let guard = 0; guard < widgets.length; guard += 1) {
    const rows = packRows(current, true);
    const { page, offset } = assignPages(rows, "multi", capacity);
    const from = rows.findIndex((row) => row.items.some((item) => item.id === fromId));
    const next = rows.findIndex((_, index) => index > 0 && page[index] > page[index - 1] && page[index - 1] >= page[from]);
    if (from < 0 || next < 0) return current;
    // Only the page after the resized one is adjusted by height; later pages just flow.
    if (page[next - 1] !== page[from]) return current;
    const row = rows[next];
    if (keptApart(row.items[0], rows[next - 1].items[0])) return current;
    const free = capacity - offset[next - 1] - rows[next - 1].height - ROW_GAP;
    const broken = row.items[0].pageBreakBefore === true;
    if (free < Math.min(MIN_WIDGET_HEIGHT, row.height)) return current;
    const height = Math.min(row.height, free);
    // A text is as high as its words, so it cannot be lowered into the room.
    if (row.items.some((item) => fitsContent(item) && widgetHeight(item) > height)) return current;
    const ids = new Set(row.items.map((item) => item.id));
    const after = rows[next + 1]?.items[0];
    const onSamePage = after !== undefined && page[next + 1] === page[next];
    current = current.map((widget) => {
      if (ids.has(widget.id)) {
        const lower = widgetHeight(widget) > height ? exactSizePatch(widgetWidth(widget), height, minWidgetHeight(widget)) : {};
        return { ...widget, ...lower, pageBreakBefore: undefined, rowBreakBefore: broken ? true : widget.rowBreakBefore };
      }
      return broken && onSamePage && widget.id === after.id ? { ...widget, pageBreakBefore: true } : widget;
    });
  }
  return current;
}

/**
 * After a widget grew in the multi-page report, the rows that no longer fit its page go to the next page
 * (owner request 2026-12-20): to the top of the page that is there, or to a new page when there is none.
 * Each move is a page break, so the pages are the same in every view and in the API. When the next page
 * then overflows in turn, its last rows go on the same way. Returns the widgets unchanged when nothing
 * moves. Pure.
 */
export function carryOver(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation">,
  fromId: string
): WidgetModel[] {
  if (layout.mode !== "multi") return widgets;
  const capacity = pageContentHeight(layout.orientation);
  let current = widgets;
  // Each turn makes one more page start explicit, so this ends; the cap is a guard only.
  for (let guard = 0; guard <= widgets.length; guard += 1) {
    const rows = packRows(current, true);
    const { page } = assignPages(rows, "multi", capacity);
    const from = rows.findIndex((row) => row.items.some((item) => item.id === fromId));
    if (from < 0) return current;
    const over = rows.findIndex((row, index) => index > from && page[index] > page[index - 1] && row.items[0].pageBreakBefore !== true);
    if (over < 0) return current;
    // The page that starts after them takes them at its top: its break goes to the first row carried.
    const next = rows.findIndex((row, index) => index > over && row.items[0].pageBreakBefore === true);
    const first = rows[over].items[0].id;
    const joined = next >= 0 && !keptApart(rows[over].items[0], rows[next].items[0]) ? rows[next].items[0].id : null;
    current = current.map((widget) =>
      widget.id === first
        ? { ...widget, pageBreakBefore: true, rowBreakBefore: undefined }
        : widget.id === joined
          ? { ...widget, pageBreakBefore: undefined }
          : widget
    );
  }
  return current;
}

/** One widget's change after a resize, with the freeform position when it was pushed there. */
export interface PushChange extends ResizeChange {
  position?: Point;
}

interface PushBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Pushes boxes out of the way of `movedId` after it changed size, so nothing overlaps. A box that
 *  sat wholly to the right of the moved box's OLD size is pushed right (the width grew into it); any
 *  other is pushed down. A pushed box pushes the boxes it now meets in turn. Pure; returns the boxes
 *  that moved. */
function pushApart(boxes: PushBox[], movedId: string, before: PushBox): Map<string, PushBox> {
  const current = new Map(boxes.map((box) => [box.id, { ...box }]));
  const previous = new Map(boxes.map((box) => [box.id, { ...box }]));
  previous.set(movedId, before);
  const moved = new Map<string, PushBox>();
  const queue = [movedId];
  // Each push moves a box strictly right or down, so this ends; the cap is a guard only.
  for (let guard = 0; queue.length > 0 && guard < boxes.length * boxes.length + 10; guard += 1) {
    const pusher = current.get(queue.shift() as string);
    if (!pusher) continue;
    const old = previous.get(pusher.id) ?? pusher;
    for (const box of current.values()) {
      if (box.id === pusher.id || box.id === movedId) continue;
      if (!overlaps(pusher, box, WIDGET_GAP - FIT_EPSILON)) continue;
      previous.set(box.id, { ...box });
      const right = box.x >= old.x + old.w - FIT_EPSILON;
      const next = right
        ? { ...box, x: pusher.x + pusher.w + WIDGET_GAP }
        : { ...box, y: pusher.y + pusher.h + WIDGET_GAP };
      current.set(box.id, next);
      moved.set(box.id, next);
      queue.push(box.id);
    }
  }
  return moved;
}

/** Everything a resize changes, in every layout, so a widget that grows never covers another one:
 *  - report modes: the widgets around it are resized (see `reflowResize`);
 *  - freeform: widgets in the way are pushed right (when the width grew into them) or down, in turn.
 *  The first change is always the resized widget itself. Pure. A layout change, never a version. */
export function resizeChanges(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation">,
  id: string,
  width: number,
  height: number,
  edge?: ResizeEdge
): PushChange[] {
  const target = widgets.find((widget) => widget.id === id);
  if (!target) return [];
  const changes: PushChange[] = reflowResize(widgets, layout, id, width, height, edge);
  // The freeform positions are kept for when the person goes back to freeform: the widgets in the
  // way there are pushed too, so that view never shows two on top of each other either.
  for (const push of freeformPushes(widgets, target, width, height)) {
    const existing = changes.find((change) => change.id === push.id);
    if (existing) existing.position = push.position;
    else changes.push(push);
  }
  return changes;
}

function freeformPushes(
  widgets: WidgetModel[],
  target: WidgetModel,
  width: number,
  height: number
): PushChange[] {
  const box = (widget: WidgetModel): PushBox => ({
    id: widget.id,
    x: widget.position.x,
    y: widget.position.y,
    w: widgetWidth(widget),
    h: widgetHeight(widget),
  });
  const boxes = widgets.map((widget) =>
    widget.id === target.id ? { ...box(widget), w: width, h: height } : box(widget)
  );
  const moved = pushApart(boxes, target.id, box(target));
  return [...moved.values()].map((moved) => ({
    id: moved.id,
    patch: {},
    position: { x: moved.x, y: moved.y },
  }));
}

/** The widgets with a set of resize changes applied (for a live preview while dragging). Pure. */
export function applyResizeChanges(widgets: WidgetModel[], changes: PushChange[]): WidgetModel[] {
  if (changes.length === 0) return widgets;
  const byId = new Map(changes.map((change) => [change.id, change]));
  return widgets.map((widget) => {
    const change = byId.get(widget.id);
    if (!change) return widget;
    const next: WidgetModel = { ...widget, ...change.patch };
    if (change.position) next.position = change.position;
    return next;
  });
}

/** The report after a resize: every change applied, and the pages filled again. While a handle is
 *  dragged (`hold`) a widget that is first on its page stays on it; on release it may move to the page
 *  before, which is filled first. Pure. */
export function resizeReport(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation" | "pages">,
  id: string,
  size: { width: number; height: number; edge?: ResizeEdge },
  hold = false
): WidgetModel[] {
  const resized = applyResizeChanges(
    widgets,
    resizeChanges(widgets, layout, id, size.width, size.height, size.edge)
  );
  const first = hold && layout.mode === "multi" && layout.pages.some((page) => page.index > 0 && page.widgetIds[0] === id);
  const filled = fillPages(
    first ? resized.map((widget) => (widget.id === id ? { ...widget, pageBreakBefore: true } : widget)) : resized,
    layout,
    id
  );
  return carryOver(filled, layout, id);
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
  /** The active page layout preset, for its empty slots. */
  preset?: PageLayoutPreset | null;
  /** Add empty-slot frames after the real widgets (report modes only, needs a preset). They are
   *  purely visual: never part of `pages[].widgetIds`, `positions` or the counts. */
  placeholders?: boolean;
  /** Draw at least this many pages in the multi-page mode, so blank pages the person added stay
   *  even when no widget is on them. Absent or 0: pages exist only where widgets are. */
  minPages?: number;
  /** How the pages are turned. Default horizontal. */
  orientation?: PageOrientation;
}

export function computeLayout(
  widgets: WidgetModel[],
  mode: LayoutMode,
  options: LayoutOptions = {}
): LayoutResult {
  const result = computeLayoutCore(widgets, mode, options);
  const wanted = options.minPages ?? 0;
  if (mode !== "multi" || result.pages.length >= wanted) return result;
  // Blank pages after the last one: same frame, no widgets. They count as pages ("n of m").
  const first = result.pages[0];
  const pages = [...result.pages];
  for (let index = pages.length; index < wanted; index += 1) {
    pages.push({
      id: `page-${index}`,
      index,
      origin: { x: index * (PAGE_FRAME_WIDTH + PAGE_GAP), y: 0 },
      size: first.size,
      widgetIds: [],
    });
  }
  return { ...result, pages, pageCount: Math.max(result.pageCount, wanted) };
}

function computeLayoutCore(
  widgets: WidgetModel[],
  mode: LayoutMode,
  options: LayoutOptions
): LayoutResult {
  if (mode === "freeform") {
    const positions: Record<string, Point> = {};
    for (const widget of widgets) positions[widget.id] = widget.position;
    return {
      mode,
      orientation: options.orientation ?? "landscape",
      positions,
      pages: [],
      pageCount: 0,
      widgetCount: widgets.length,
      placeholders: [],
    };
  }

  const orientation = options.orientation ?? "landscape";
  const preset = options.preset ?? null;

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
  const capacity = pageContentHeight(orientation);
  const realAssign = assignPages(realRows, pageMode, capacity);
  const assign =
    fillers.length > 0 ? assignPages(rows, pageMode, capacity) : realAssign;
  // The reported count covers real widgets only, so placeholders never change the status.
  const pageCount = realAssign.pageCount;
  const drawnPages = assign.pageCount;
  // Every page has the same size, however many rows it holds.
  const height =
    PAGE_PADDING * 2 +
    PAGE_HEADER_HEIGHT +
    (mode === "single" ? Math.max(assign.contentHeight, capacity) : capacity);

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
      assign.offset[rowIndex];
    let x = page.origin.x + PAGE_PADDING;
    for (const item of row.items) {
      if (fillerIds.has(item.id)) {
        placeholders.push({ id: item.id, size: item.size, position: { x, y } });
      } else {
        positions[item.id] = { x, y };
        page.widgetIds.push(item.id);
      }
      x += widgetWidth(item) + WIDGET_GAP;
    }
  });

  return { mode, orientation, positions, pages, pageCount, widgetCount: widgets.length, placeholders };
}

/** Where a dragged widget would land in a report mode: in front of `beforeId`, or at the end when it
 *  is null. `startsPage`: it was dropped on a blank page, so it starts that page. `bar` is the
 *  insertion line to draw, in canvas units. */
export interface ReorderTarget {
  beforeId: string | null;
  startsPage?: boolean;
  bar: { x: number; y: number; height: number };
}

/** Works out where a widget dropped at `point` (its centre, in canvas units) goes, from where the
 *  other widgets are drawn. The report order is the draft array order, so a drop is an insertion
 *  next to the nearest widget: before it on its left half, after it on its right half (or above or
 *  below it in a stack). Where the widgets then land is the packer's job: if the size fits the row
 *  they sit together, otherwise it takes the next free place, on this page or the next. Pure.
 *  Null when there is no other widget to drop next to. */
export function reorderTarget(
  widgets: WidgetModel[],
  positions: Record<string, Point>,
  draggedId: string,
  point: Point
): ReorderTarget | null {
  const others = widgets.filter((w) => w.id !== draggedId && positions[w.id]);
  if (others.length === 0) return null;

  let best = others[0];
  let bestDistance = Infinity;
  for (const widget of others) {
    const { x, y } = positions[widget.id];
    const dx = Math.max(x - point.x, 0, point.x - (x + widgetWidth(widget)));
    const dy = Math.max(y - point.y, 0, point.y - (y + widgetHeight(widget)));
    const distance = Math.hypot(dx, dy);
    if (distance < bestDistance) {
      best = widget;
      bestDistance = distance;
    }
  }

  const { x, y } = positions[best.id];
  const width = widgetWidth(best);
  const height = widgetHeight(best);
  const sameRow = point.y >= y && point.y <= y + height;
  const before = sameRow ? point.x < x + width / 2 : point.y < y;
  if (before) {
    return { beforeId: best.id, bar: { x: x - WIDGET_GAP / 2, y, height } };
  }
  const index = others.indexOf(best);
  return {
    beforeId: others[index + 1]?.id ?? null,
    bar: { x: x + width + WIDGET_GAP / 2, y, height },
  };
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlaps(a: Rect, b: Rect, margin: number): boolean {
  return (
    a.x < b.x + b.w + margin &&
    b.x < a.x + a.w + margin &&
    a.y < b.y + b.h + margin &&
    b.y < a.y + a.h + margin
  );
}

/** Works out a drop of a widget whose top-left corner is at `topLeft` (canvas units): next to the
 *  nearest widget, or first on a blank page. The layout then fills the pages again. Pure. */
export function dropPlan(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "pages" | "positions">,
  draggedId: string,
  topLeft: Point
): ReorderTarget | null {
  const widget = widgets.find((w) => w.id === draggedId);
  if (!widget) return null;
  const centre = { x: topLeft.x + widgetWidth(widget) / 2, y: topLeft.y + widgetHeight(widget) / 2 };
  const blank = layout.pages.find(
    (page) =>
      page.widgetIds.length === 0 &&
      centre.x >= page.origin.x &&
      centre.x <= page.origin.x + page.size.width &&
      centre.y >= page.origin.y &&
      centre.y <= page.origin.y + page.size.height
  );
  if (!blank) return reorderTarget(widgets, layout.positions, draggedId, centre);
  return {
    beforeId: null,
    startsPage: true,
    bar: {
      x: blank.origin.x + PAGE_PADDING - WIDGET_GAP / 2,
      y: blank.origin.y + PAGE_PADDING + PAGE_HEADER_HEIGHT,
      height: widgetHeight(widget),
    },
  };
}

/** Where a new widget goes in the report order so it lands on one page: right after that page's last
 *  widget, or at the end as the start of a blank page. Null when the page has no room for it. Pure. */
export function spotOnPage(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation" | "pages">,
  pageIndex: number,
  size: WidgetSize,
  height: number
): { index: number; startsPage: boolean } | null {
  const frame = layout.pages[pageIndex];
  if (layout.mode === "freeform" || !frame) return null;
  if (frame.widgetIds.length === 0) return { index: widgets.length, startsPage: widgets.length > 0 };
  const last = frame.widgetIds[frame.widgetIds.length - 1];
  const index = widgets.findIndex((widget) => widget.id === last) + 1;
  const probe = { ...widgets[index - 1], id: "probe", size, width: undefined, height, pageBreakBefore: undefined, rowBreakBefore: undefined };
  const next = [...widgets.slice(0, index), probe, ...widgets.slice(index)];
  const page = computeLayout(next, layout.mode, { orientation: layout.orientation }).pages[pageIndex];
  return page?.widgetIds.includes("probe") ? { index, startsPage: false } : null;
}

/** Moves a whole page to a new position in the multi-page report. The report order follows the new
 *  page order, and each page starts where it did, so the pages stay as they were. Blank pages are at
 *  the end, so they have no place of their own. Null when the move is not possible (not the
 *  multi-page mode, or the same place). Pure. */
export function reorderPages(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "pages">,
  from: number,
  to: number
): WidgetModel[] | null {
  const pages = layout.pages;
  if (layout.mode !== "multi" || from === to || !pages[from] || !pages[to]) return null;
  const order = pages.map((page) => page.widgetIds);
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);
  const byId = new Map(widgets.map((widget) => [widget.id, widget]));
  return order
    .filter((ids) => ids.length > 0)
    .flatMap((ids, page) =>
      ids.flatMap((id, index) => {
        const widget = byId.get(id);
        return widget ? [{ ...widget, pageBreakBefore: page > 0 && index === 0 ? true : undefined }] : [];
      })
    );
}
