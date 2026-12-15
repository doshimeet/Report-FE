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
import { studioOf } from "./studio-widget";
import {
  MIN_WIDGET_WIDTH,
  PAGE_WIDTH,
  WIDGET_GAP,
  WIDGET_HEIGHT,
  WIDGET_WIDTH,
  dimensionsPatch,
  exactSizePatch,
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
/** Widget rows on one page in multi-page mode when no page layout preset is active (a preset sets
 *  its own row count). Page frames are always at least this tall, so one empty or short report still
 *  looks like a page. */
export const ROWS_PER_PAGE = 2;
/** Vertical gap between pages in multi-page mode. */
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

/** Distance between the tops of two pages in report space. */
export function pageStride(orientation: PageOrientation = "landscape"): number {
  return pageContentHeight(orientation) + ROW_GAP;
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
  /** Custom dimensions, when the widget has them (see `widgetWidth`). Virtual slots never do. */
  width?: number;
  height?: number;
  /** Starts a new page (see PAGE BREAKS above). Virtual slots never set it. */
  pageBreakBefore?: boolean;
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
    const section = (item: Packable) => "content" in item && studioOf(item as WidgetModel)?.kind === "container";
    if (current.length > 0 && (breakHere || needed > PAGE_WIDTH + FIT_EPSILON || section(widget) || section(current[0]))) {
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
 *  widget area). Multi: a page holds `rowsPerPage` rows and at most `capacity` height, and a row that
 *  starts a page begins a new one. Single: one page, rows run on. */
function assignPages(
  rows: PackedRow<unknown>[],
  mode: "single" | "multi",
  rowsPerPage: number,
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
    if (current < 0 || row.startsPage || used >= rowsPerPage || nextHeight > capacity) {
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

/** Resizing a widget re-fits its row in the report modes, so the row keeps filling the page width:
 *  - the other widgets of its row share the width that is left, equally;
 *  - a widget that was alone on its row and shrinks pulls the next widget up beside it (not across a
 *    page break), so shrinking a full-width widget makes room for its neighbour; the widgets left
 *    behind on that next row share its width in turn;
 *  - a neighbour that would end up narrower than the smallest width moves to the next row instead
 *    and keeps its size (so growing a widget to the full width pushes its neighbours down).
 *  Freeform and the free (pinned) layout have no rows: only the widget itself changes. Pure.
 *  The first change is always the resized widget itself. A layout change, never a version (R-14). */
export function reflowResize(
  widgets: WidgetModel[],
  mode: LayoutMode,
  id: string,
  width: number,
  height: number
): ResizeChange[] {
  const own = dimensionsPatch(width, height);
  const changes: ResizeChange[] = [{ id, patch: own }];
  const target = widgets.find((widget) => widget.id === id);
  if (!target || mode === "freeform" || widgets.some((widget) => widget.placement)) return changes;

  const newWidth = own.width ?? WIDGET_WIDTH[own.size ?? target.size];
  const honourBreaks = mode === "multi";
  const rows = packRows(widgets, honourBreaks);
  const rowIndex = rows.findIndex((row) => row.items.some((item) => item.id === id));
  if (rowIndex < 0) return changes;

  let mates = rows[rowIndex].items.filter((item) => item.id !== id);
  let leftBehind: WidgetModel[] = [];
  if (mates.length === 0 && newWidth < widgetWidth(target)) {
    const nextRow = rows[rowIndex + 1]?.items ?? [];
    const next = nextRow[0];
    const blocked = !next || (honourBreaks && next.pageBreakBefore === true);
    if (!blocked) {
      mates = [next];
      leftBehind = nextRow.slice(1);
    }
  }

  // Drop neighbours from the end until each one left gets at least the smallest width.
  const share = (count: number) => (PAGE_WIDTH - newWidth - count * WIDGET_GAP) / count;
  while (mates.length > 0 && share(mates.length) < MIN_WIDGET_WIDTH - FIT_EPSILON) mates = mates.slice(0, -1);
  if (mates.length === 0) return changes;

  // Whole units, with the rounding remainder on the last one, so the row never exceeds the page.
  const each = Math.floor(share(mates.length));
  const last = PAGE_WIDTH - newWidth - mates.length * WIDGET_GAP - each * (mates.length - 1);
  mates.forEach((mate, index) => {
    const mateWidth = index === mates.length - 1 ? last : each;
    if (Math.abs(mateWidth - widgetWidth(mate)) < 0.5) return;
    changes.push({ id: mate.id, patch: exactSizePatch(mateWidth, widgetHeight(mate)) });
  });
  // The pulled widget actually joined the row (it was not dropped above): its old row re-fills.
  if (mates.length === 1 && leftBehind.length > 0) {
    const count = leftBehind.length;
    const width = Math.floor((PAGE_WIDTH - (count - 1) * WIDGET_GAP) / count);
    const rest = PAGE_WIDTH - (count - 1) * WIDGET_GAP - width * (count - 1);
    leftBehind.forEach((item, index) => {
      const itemWidth = index === count - 1 ? rest : width;
      if (Math.abs(itemWidth - widgetWidth(item)) < 0.5) return;
      changes.push({ id: item.id, patch: exactSizePatch(itemWidth, widgetHeight(item)) });
    });
  }
  return changes;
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
 *  other is pushed down. A pushed box pushes the boxes it now overlaps in turn. With bounds, a push
 *  right that would leave the page goes down instead, and a push down past the bottom marks the box
 *  as having no room (`overflow`). Pure; returns the boxes that moved. */
function pushApart(
  boxes: PushBox[],
  movedId: string,
  before: PushBox,
  bounds: { width: number; height: number } | null
): { moved: Map<string, PushBox>; overflow: Set<string> } {
  const current = new Map(boxes.map((box) => [box.id, { ...box }]));
  const previous = new Map(boxes.map((box) => [box.id, { ...box }]));
  previous.set(movedId, before);
  const moved = new Map<string, PushBox>();
  const overflow = new Set<string>();
  const queue = [movedId];
  // Each push moves a box strictly right or down, so this ends; the cap is a guard only.
  for (let guard = 0; queue.length > 0 && guard < boxes.length * boxes.length + 10; guard += 1) {
    const pusher = current.get(queue.shift() as string);
    if (!pusher || overflow.has(pusher.id)) continue;
    const old = previous.get(pusher.id) ?? pusher;
    for (const box of current.values()) {
      if (box.id === pusher.id || box.id === movedId || overflow.has(box.id)) continue;
      if (!overlaps(pusher, box, WIDGET_GAP - FIT_EPSILON)) continue;
      previous.set(box.id, { ...box });
      const right = box.x >= old.x + old.w - FIT_EPSILON;
      let next = right
        ? { ...box, x: pusher.x + pusher.w + WIDGET_GAP }
        : { ...box, y: pusher.y + pusher.h + WIDGET_GAP };
      if (bounds && next.x + next.w > bounds.width + FIT_EPSILON) {
        next = { ...box, y: pusher.y + pusher.h + WIDGET_GAP };
      }
      if (bounds && next.y + next.h > bounds.height + FIT_EPSILON) {
        overflow.add(box.id);
        moved.delete(box.id);
        continue;
      }
      current.set(box.id, next);
      moved.set(box.id, next);
      queue.push(box.id);
    }
  }
  return { moved, overflow };
}

/** Everything a resize changes, in every layout, so a widget that grows pushes the others away and
 *  never covers one:
 *  - report modes with rows: the row re-fits (see `reflowResize`), and taller rows move the next ones
 *    down (onto the next page when the page is full);
 *  - freeform: widgets in the way are pushed right (when the width grew into them) or down, in turn;
 *  - the free (pinned) layout: pinned widgets on the same page are pushed the same way inside the
 *    page, and one with no room left is handed back to the flow (it takes the next free place). The
 *    flowing widgets arrange around the pinned ones by themselves.
 *  The first change is always the resized widget itself. Pure. A layout change, never a version. */
export function resizeChanges(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation" | "positions" | "pages">,
  id: string,
  width: number,
  height: number
): PushChange[] {
  const target = widgets.find((widget) => widget.id === id);
  if (!target) return [];
  const changes = reportResizeChanges(widgets, layout, target, width, height);
  if (layout.mode === "freeform") return changes;
  // The freeform positions are kept for when the person goes back to freeform: the widgets in the
  // way there are pushed too, so that view never shows two on top of each other either.
  const freeform = freeformPushes(widgets, target, width, height);
  for (const push of freeform) {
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
  const { moved } = pushApart(boxes, target.id, box(target), null);
  return [...moved.values()].map((moved) => ({
    id: moved.id,
    patch: {},
    position: { x: moved.x, y: moved.y },
  }));
}

function reportResizeChanges(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation" | "positions" | "pages">,
  target: WidgetModel,
  width: number,
  height: number
): PushChange[] {
  const id = target.id;
  const pinnedLayout = layout.mode !== "freeform" && widgets.some((widget) => widget.placement);
  if (layout.mode !== "freeform" && !pinnedLayout) {
    return reflowResize(widgets, layout.mode, id, width, height);
  }
  const own: PushChange = { id, patch: dimensionsPatch(width, height) };
  const before = (widget: WidgetModel, at: Point): PushBox => ({
    id: widget.id,
    x: at.x,
    y: at.y,
    w: widgetWidth(widget),
    h: widgetHeight(widget),
  });

  if (layout.mode === "freeform") return [own, ...freeformPushes(widgets, target, width, height)];

  // The free layout: only a pinned widget pushes, inside its own page.
  const at = layout.positions[id];
  const frame = at
    ? layout.pages.find((page) => page.widgetIds.includes(id))
    : undefined;
  if (!target.placement || !at || !frame) return [own];
  const originX = frame.origin.x + PAGE_PADDING;
  const originY = frame.origin.y + PAGE_PADDING + PAGE_HEADER_HEIGHT;
  const contentHeight = pageContentHeight(layout.orientation);
  const baseY = layout.mode === "multi" ? frame.index * pageStride(layout.orientation) : 0;
  const local = (point: Point) => ({ x: point.x - originX, y: point.y - originY });

  // The resized widget stays inside the page: it moves up or left when it would cross the edge.
  const start = local(at);
  const x = clamp(start.x, 0, Math.max(0, PAGE_WIDTH - width));
  const y = layout.mode === "multi" ? clamp(start.y, 0, Math.max(0, contentHeight - height)) : start.y;
  if (x !== start.x || y !== start.y) own.patch = { ...own.patch, placement: { x, y: baseY + y } };

  const boxes: PushBox[] = [{ id, x, y, w: width, h: height }];
  for (const widget of widgets) {
    if (widget.id === id || !widget.placement || !frame.widgetIds.includes(widget.id)) continue;
    const point = layout.positions[widget.id];
    if (point) boxes.push(before(widget, local(point)));
  }
  const bounds =
    layout.mode === "multi" ? { width: PAGE_WIDTH, height: contentHeight } : { width: PAGE_WIDTH, height: Infinity };
  const { moved, overflow } = pushApart(boxes, id, { ...before(target, start) }, bounds);
  const changes: PushChange[] = [own];
  for (const box of moved.values()) {
    changes.push({ id: box.id, patch: { placement: { x: box.x, y: baseY + box.y } } });
  }
  for (const other of overflow) changes.push({ id: other, patch: { placement: undefined } });
  return changes;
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
      origin: { x: 0, y: index * (first.size.height + PAGE_GAP) },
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

  // Any pinned widget (dropped in a free place) switches to the free layout (see below).
  const orientation = options.orientation ?? "landscape";
  if (widgets.some((widget) => widget.placement)) return computeFreeLayout(widgets, mode, orientation);

  const preset = options.preset ?? null;
  const rowsPerPage = preset ? Math.max(preset.rows.length, 1) : rowsForOrientation(orientation);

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
  // A page's widget area holds at least two default rows, whatever the preset (the frame never shrinks).
  const frameRows = Math.max(rowsPerPage, rowsForOrientation(orientation));
  const capacity = frameRows * WIDGET_HEIGHT + (frameRows - 1) * ROW_GAP;
  const realAssign = assignPages(realRows, pageMode, rowsPerPage, capacity);
  const assign =
    fillers.length > 0 ? assignPages(rows, pageMode, rowsPerPage, capacity) : realAssign;
  // The reported count covers real widgets only, so placeholders never change the status.
  const pageCount = realAssign.pageCount;
  const drawnPages = assign.pageCount;
  // The frame keeps its size whatever the preset: a one-row preset leaves room below (accepted).
  const height =
    PAGE_PADDING * 2 +
    PAGE_HEADER_HEIGHT +
    (mode === "single" ? Math.max(assign.contentHeight, capacity) : capacity);

  const pages: PageFrame[] = Array.from({ length: drawnPages }, (_, index) => ({
    id: `page-${index}`,
    index,
    origin: { x: 0, y: index * (height + PAGE_GAP) },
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

// ---------------------------------------------------------------------------------------------
// FREE PLACEMENT. A widget dropped in a free place is PINNED: it keeps `placement` (x across the
// page, y down the pages) and the other widgets, which still flow in the report order, arrange
// around it. No two widgets overlap: flowing widgets only take free room, and a drop only lands
// where there is room (see `dropPlan`). With no pinned widget the row layout above is used and
// nothing here runs. PROPOSED values (R-35): the page content height is two default rows, pages
// are stacked at that height plus the row gap, and a drop snaps to an 8-unit grid.
// ---------------------------------------------------------------------------------------------

const DROP_GRID = 8;
/** Free room kept around a widget dropped by hand, so two never touch. */
const DROP_MARGIN = 8;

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

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

function computeFreeLayout(
  widgets: WidgetModel[],
  mode: "single" | "multi",
  orientation: PageOrientation
): LayoutResult {
  const multi = mode === "multi";
  const PAGE_CONTENT_HEIGHT = pageContentHeight(orientation);
  const PAGE_STRIDE = pageStride(orientation);
  const placed: { page: number; rect: Rect }[] = [];
  const where = new Map<string, { page: number; rect: Rect }>();
  let lastPage = 0;

  // 1. Pinned widgets keep their place, kept inside their page.
  for (const widget of widgets) {
    if (!widget.placement) continue;
    const w = widgetWidth(widget);
    const h = widgetHeight(widget);
    const x = clamp(Math.round(widget.placement.x), 0, PAGE_WIDTH - w);
    let page = 0;
    let y = Math.max(0, Math.round(widget.placement.y));
    if (multi) {
      page = Math.floor(y / PAGE_STRIDE);
      y = clamp(y - page * PAGE_STRIDE, 0, PAGE_CONTENT_HEIGHT - h);
    }
    const entry = { page, rect: { x, y, w, h } };
    placed.push(entry);
    where.set(widget.id, entry);
    lastPage = Math.max(lastPage, page);
  }

  // 2. The others flow in the report order, into the first free room after the previous one.
  let cursor = { page: 0, y: 0, x: 0 };
  let flowCount = 0;
  for (const widget of widgets) {
    if (widget.placement) continue;
    const w = widgetWidth(widget);
    const h = widgetHeight(widget);
    if (multi && widget.pageBreakBefore && flowCount > 0) {
      cursor = { page: cursor.page + 1, y: 0, x: 0 };
    }
    let found: { page: number; x: number; y: number } | null = null;
    for (let page = cursor.page; found === null; page += 1) {
      const rects = placed.filter((p) => p.page === page).map((p) => p.rect);
      const xs = new Set([0, ...rects.map((r) => r.x + r.w + WIDGET_GAP)]);
      const ys = new Set([0, ...rects.map((r) => r.y + r.h + WIDGET_GAP)]);
      const candidates: { x: number; y: number }[] = [];
      for (const y of ys) for (const x of xs) candidates.push({ x, y });
      candidates.sort((a, b) => a.y - b.y || a.x - b.x);
      for (const { x, y } of candidates) {
        if (page === cursor.page && (y < cursor.y || (y === cursor.y && x < cursor.x))) continue;
        if (x + w > PAGE_WIDTH + FIT_EPSILON) continue;
        if (multi && y + h > PAGE_CONTENT_HEIGHT + FIT_EPSILON) continue;
        // Candidates already sit a gap away from the rects they follow; only keep clear of the rest.
        if (rects.some((r) => overlaps({ x, y, w, h }, r, DROP_MARGIN - FIT_EPSILON))) continue;
        found = { page, x, y };
        break;
      }
      // Single page: it always fits below the last widget. Multi: an empty page always fits it.
      if (!multi && found === null) break;
    }
    const spot = found ?? { page: 0, x: 0, y: 0 };
    const entry = { page: spot.page, rect: { x: spot.x, y: spot.y, w, h } };
    placed.push(entry);
    where.set(widget.id, entry);
    cursor = { page: spot.page, y: spot.y, x: spot.x };
    lastPage = Math.max(lastPage, spot.page);
    flowCount += 1;
  }

  const pageCount = Math.max(1, lastPage + 1);
  const bottom = placed.reduce((edge, p) => Math.max(edge, p.rect.y + p.rect.h), 0);
  const contentHeight = multi ? PAGE_CONTENT_HEIGHT : Math.max(PAGE_CONTENT_HEIGHT, bottom);
  const height = PAGE_PADDING * 2 + PAGE_HEADER_HEIGHT + contentHeight;
  const pages: PageFrame[] = Array.from({ length: pageCount }, (_, index) => ({
    id: `page-${index}`,
    index,
    origin: { x: 0, y: index * (height + PAGE_GAP) },
    size: { width: PAGE_FRAME_WIDTH, height },
    widgetIds: [],
  }));
  const positions: Record<string, Point> = {};
  for (const widget of widgets) {
    const entry = where.get(widget.id);
    if (!entry) continue;
    const page = pages[entry.page];
    positions[widget.id] = {
      x: page.origin.x + PAGE_PADDING + entry.rect.x,
      y: page.origin.y + PAGE_PADDING + PAGE_HEADER_HEIGHT + entry.rect.y,
    };
    page.widgetIds.push(widget.id);
  }
  return { mode, orientation, positions, pages, pageCount, widgetCount: widgets.length, placeholders: [] };
}

export interface DropPlan {
  placement: Point;
  rect: { x: number; y: number; width: number; height: number };
}

export interface GuideBox { x: number; y: number; width: number; height: number }
export interface AlignmentGuide { axis: "x" | "y"; at: number; start: number; end: number }

/** Finds the closest edge or centre on each axis of the resized widget. */
export function alignmentGuides(box: GuideBox, references: GuideBox[], tolerance = 6): AlignmentGuide[] {
  const result: AlignmentGuide[] = [];
  for (const axis of ["x", "y"] as const) {
    const along = axis === "x" ? "width" : "height";
    const across = axis === "x" ? "y" : "x";
    const span = axis === "x" ? "height" : "width";
    const edge = box[axis] + box[along];
    const middle = box[axis] + box[along] / 2;
    let best: AlignmentGuide | undefined;
    let distance = tolerance;
    for (const ref of references) {
      const gap = Math.max(ref[across] - (box[across] + box[span]), box[across] - (ref[across] + ref[span]), 0);
      if (gap > 180) continue;
      const centre = ref[axis] + ref[along] / 2;
      for (const [from, to] of [[edge, ref[axis]], [edge, ref[axis] + ref[along]], [edge, centre], [middle, centre]]) {
        const delta = Math.abs(from - to);
        if (delta > distance) continue;
        distance = delta;
        best = { axis, at: to, start: Math.min(box[across], ref[across]), end: Math.max(box[across] + box[span], ref[across] + ref[span]) };
      }
    }
    if (best) result.push(best);
  }
  return result;
}

/** Works out a drop of `widget` whose top-left corner is at `topLeft` (canvas units). On the page
 *  under the widget's centre, it looks for the free spot nearest to where it was dropped, on an
 *  8-unit grid, inside the page and clear of every other widget. Reject a drop when the closest
 *  free spot is beyond the snap distance. */
export function dropPlan(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation" | "pages" | "positions">,
  draggedId: string,
  topLeft: Point
): DropPlan | null {
  const widget = widgets.find((w) => w.id === draggedId);
  if (!widget) return null;
  const w = widgetWidth(widget);
  const h = widgetHeight(widget);
  const centre = { x: topLeft.x + w / 2, y: topLeft.y + h / 2 };

  const frame = layout.pages.find(
    (page) =>
      centre.x >= page.origin.x &&
      centre.x <= page.origin.x + page.size.width &&
      centre.y >= page.origin.y &&
      centre.y <= page.origin.y + page.size.height
  );
  if (!frame) return null;

  const originX = frame.origin.x + PAGE_PADDING;
  const originY = frame.origin.y + PAGE_PADDING + PAGE_HEADER_HEIGHT;
  const contentHeight = frame.size.height - 2 * PAGE_PADDING - PAGE_HEADER_HEIGHT;
  const maxX = PAGE_WIDTH - w;
  const maxY = contentHeight - h;
  if (maxX < 0 || maxY < 0) return null;

  const obstacles: Rect[] = [];
  for (const other of widgets) {
    const at = layout.positions[other.id];
    if (other.id === draggedId || !at) continue;
    obstacles.push({
      x: at.x - originX,
      y: at.y - originY,
      w: widgetWidth(other),
      h: widgetHeight(other),
    });
  }

  const wantX = clamp(topLeft.x - originX, 0, maxX);
  const wantY = clamp(topLeft.y - originY, 0, maxY);
  let best: { x: number; y: number } | null = null;
  let bestDistance = (2 * DROP_GRID) ** 2;
  const axis = (max: number) => {
    const values: number[] = [];
    for (let v = 0; v <= max; v += DROP_GRID) values.push(v);
    if (values[values.length - 1] !== max) values.push(max);
    return values;
  };
  const ys = axis(maxY);
  for (const x of axis(maxX)) {
    for (const y of ys) {
      const distance = (x - wantX) ** 2 + (y - wantY) ** 2;
      if (distance >= bestDistance) continue;
      const rect = { x, y, w, h };
      if (obstacles.some((o) => overlaps(rect, o, DROP_MARGIN))) continue;
      best = { x, y };
      bestDistance = distance;
    }
  }
  if (!best) return null;

  const multi = layout.mode === "multi";
  return {
    placement: { x: best.x, y: multi ? frame.index * pageStride(layout.orientation) + best.y : best.y },
    rect: { x: originX + best.x, y: originY + best.y, width: w, height: h },
  };
}

/** The first manual move switches to placed layout. Preserve the displayed positions so this
 *  switch and later moves leave every other widget where it was. */
export function applyDrop(widgets: WidgetModel[], layout: LayoutResult, id: string, plan: DropPlan): WidgetModel[] {
  const start = layout.positions[id];
  if (!start || (start.x === plan.rect.x && start.y === plan.rect.y)) return widgets;
  const pages = new Map(layout.pages.flatMap((page) => page.widgetIds.map((widgetId) => [widgetId, page] as const)));
  return widgets.map((widget) => {
    const at = layout.positions[widget.id];
    const page = pages.get(widget.id);
    if (widget.id === id) return { ...widget, placement: plan.placement };
    if (!page || !at) return widget;
    const x = at.x - page.origin.x - PAGE_PADDING;
    const y = at.y - page.origin.y - PAGE_PADDING - PAGE_HEADER_HEIGHT +
      (layout.mode === "multi" ? page.index * pageStride(layout.orientation) : 0);
    return widget.placement?.x === x && widget.placement.y === y ? widget : { ...widget, placement: { x, y } };
  });
}

/** Free room on one page for a new widget of this size: the first place in reading order (top to
 *  bottom, then left to right) that is inside the page and a gap away from every widget drawn on it.
 *  Candidates are the page's corner and the places just right of or below each widget, so a new
 *  widget lines up with the others. Returns the placement (report space, as `placement` stores it),
 *  or null when the page is full. Report modes only. Pure. */
export function freeSpotOnPage(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation" | "pages" | "positions">,
  pageIndex: number,
  width: number,
  height: number
): Point | null {
  if (layout.mode === "freeform") return null;
  const frame = layout.pages[pageIndex];
  if (!frame) return null;
  const originX = frame.origin.x + PAGE_PADDING;
  const originY = frame.origin.y + PAGE_PADDING + PAGE_HEADER_HEIGHT;
  const multi = layout.mode === "multi";
  const contentHeight = multi ? pageContentHeight(layout.orientation) : Infinity;
  const rects: Rect[] = [];
  for (const widget of widgets) {
    const at = layout.positions[widget.id];
    if (!at || !frame.widgetIds.includes(widget.id)) continue;
    rects.push({ x: at.x - originX, y: at.y - originY, w: widgetWidth(widget), h: widgetHeight(widget) });
  }
  const xs = [...new Set([0, ...rects.map((r) => r.x + r.w + WIDGET_GAP)])];
  const ys = [...new Set([0, ...rects.map((r) => r.y + r.h + WIDGET_GAP)])].sort((a, b) => a - b);
  xs.sort((a, b) => a - b);
  for (const y of ys) {
    for (const x of xs) {
      if (x + width > PAGE_WIDTH + FIT_EPSILON || y + height > contentHeight + FIT_EPSILON) continue;
      const rect = { x, y, w: width, h: height };
      if (rects.some((r) => overlaps(rect, r, WIDGET_GAP - FIT_EPSILON))) continue;
      return { x, y: (multi ? frame.index * pageStride(layout.orientation) : 0) + y };
    }
  }
  return null;
}

/** Whether a pinned widget can take this size where it is drawn without overlapping another pinned
 *  widget. (Flowing widgets are never a problem: they arrange around it.) True for a widget that is
 *  not pinned. Pure. */
export function pinnedSizeFits(
  widgets: WidgetModel[],
  positions: Record<string, Point>,
  id: string,
  width: number,
  height: number
): boolean {
  const widget = widgets.find((w) => w.id === id);
  const at = positions[id];
  if (!widget?.placement || !at) return true;
  const rect = { x: at.x, y: at.y, w: width, h: height };
  return !widgets.some((other) => {
    const otherAt = positions[other.id];
    if (other.id === id || !other.placement || !otherAt) return false;
    return overlaps(
      rect,
      { x: otherAt.x, y: otherAt.y, w: widgetWidth(other), h: widgetHeight(other) },
      0
    );
  });
}

/** Moves a whole page to a new position in the multi-page report. Every widget keeps its place on its
 *  page (read from where it is drawn now) and is pinned there with the page's new index, so the
 *  pages swap exactly as drawn, whatever mix of flowing and placed widgets they hold. The report
 *  order follows the new page order. `pageCount` is the number of pages to keep, so blank pages stay.
 *  Null when the move is not possible (not the multi-page mode, or the same place). Pure. */
export function reorderPages(
  widgets: WidgetModel[],
  layout: Pick<LayoutResult, "mode" | "orientation" | "pages" | "positions" | "pageCount">,
  from: number,
  to: number
): { widgets: WidgetModel[]; pageCount: number } | null {
  if (layout.mode !== "multi") return null;
  const pages = layout.pages.slice(0, Math.max(layout.pageCount, 1));
  if (from === to || from < 0 || to < 0 || from >= pages.length || to >= pages.length) return null;

  // order[newIndex] = the old index of the page that goes there.
  const order = pages.map((_, index) => index);
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);

  const byId = new Map(widgets.map((widget) => [widget.id, widget]));
  const seen = new Set<string>();
  const result: WidgetModel[] = [];
  order.forEach((oldIndex, newIndex) => {
    const page = pages[oldIndex];
    for (const id of page.widgetIds) {
      const widget = byId.get(id);
      const at = layout.positions[id];
      if (!widget || !at) continue;
      seen.add(id);
      result.push({
        ...widget,
        placement: {
          x: at.x - page.origin.x - PAGE_PADDING,
          y: newIndex * pageStride(layout.orientation) + (at.y - page.origin.y - PAGE_PADDING - PAGE_HEADER_HEIGHT),
        },
      });
    }
  });
  // Anything not drawn on a page (none expected) stays as it was, at the end.
  for (const widget of widgets) if (!seen.has(widget.id)) result.push(widget);
  return { widgets: result, pageCount: pages.length };
}

/** Re-expresses the placed widgets for a new orientation. A placement's y counts down the pages, and
 *  the distance between pages changes with the orientation, so each page and the spot on it are read
 *  with the old distance and written with the new one. A widget that no longer fits on its page (a
 *  vertical page's third row, when turned horizontal) is handed back to the flow, so nothing
 *  overlaps. Widgets with no placement are untouched. Pure. */
export function convertOrientation(
  widgets: WidgetModel[],
  from: PageOrientation,
  to: PageOrientation
): WidgetModel[] {
  if (from === to) return widgets;
  const oldStride = pageStride(from);
  const newStride = pageStride(to);
  const newContent = pageContentHeight(to);
  return widgets.map((widget) => {
    if (!widget.placement) return widget;
    const page = Math.floor(Math.max(0, widget.placement.y) / oldStride);
    const local = widget.placement.y - page * oldStride;
    if (local + widgetHeight(widget) > newContent) return { ...widget, placement: undefined };
    return { ...widget, placement: { x: widget.placement.x, y: page * newStride + local } };
  });
}
