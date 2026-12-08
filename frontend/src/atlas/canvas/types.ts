// Canvas adapter interface (R-28). Only `canvas/reactflow` imports React Flow, so the canvas
// can be swapped (or replaced by the list-only stub) without touching the rest of the app.

import type { ReactNode } from "react";

import type {
  DropPlan,
  LayoutMode,
  PageFrame,
  PageOrientation,
  PlaceholderFrame,
} from "@/atlas/domain/layout";
import type { Point, WidgetKind, WidgetModel, WidgetSize } from "@/atlas/domain/widget";

/** The drag payload type used when a widget is dragged from the palette onto the canvas. */
export const WIDGET_DRAG_MIME = "application/x-atlas-widget";

export interface CanvasProps {
  widgets: WidgetModel[];
  selectedId: string | null;
  ariaLabel: string;
  /** Renders one widget. The canvas never knows which widget types exist (R-29). */
  renderWidget: (widget: WidgetModel, selected: boolean) => ReactNode;
  onSelect: (id: string | null) => void;
  /** Only called in freeform: in the report modes the layout is derived and dragging is off. */
  onMove: (id: string, position: Point) => void;
  /** A widget was dragged and dropped in a report mode. The plan is either a free place on the page
   *  under it (the widget is pinned there; no two widgets overlap) or, when there is no room, a spot
   *  in the report order (the layout then puts it in the next free place). Absent: dragging stays
   *  off in the report modes. */
  onReorder?: (id: string, plan: DropPlan) => void;
  /** A widget was dropped from the palette. `position` is in canvas coordinates. */
  onDropWidget: (kind: WidgetKind, position: Point) => void;

  /** A drag on a widget's right edge, bottom edge or corner ended on this width and height (a pointer
   *  shortcut: the Size control and the Width and Height fields are the keyboard path). Called once
   *  on release, and only when the size differs from the current one. A layout change, never a
   *  widget version (R-14). Absent: no handles are drawn. */
  onResize?: (id: string, dimensions: { width: number; height: number }) => void;
  /** The live size while a resize handle is dragged (null when the drag ends or is cancelled), so
   *  the caller can push the other widgets aside as the widget grows. Called on every pointer move. */
  onResizePreview?: (preview: { id: string; width: number; height: number } | null) => void;
  /** Whether a widget shows the resize handle (false while it is edited in place). Default true. */
  canResize?: (widget: WidgetModel) => boolean;
  /** Visible names of the preset sizes, for the pill shown while dragging. Required with `onResize`. */
  sizeLabels?: Record<WidgetSize, string>;

  // Layout modes. All optional, so a caller that only knows freeform keeps working.
  /** Default "freeform". */
  mode?: LayoutMode;
  /** Where each widget is drawn, by id. A widget missing here is drawn at its stored position. */
  positions?: Record<string, Point>;
  /** How the pages are turned (used to place a dropped widget on the right page). Default horizontal. */
  orientation?: PageOrientation;
  /** The page selected as a whole (zero-based), drawn in a highlight colour. Null or absent: none. */
  selectedPage?: number | null;
  /** A click on a page (its empty area, border or header) selects the whole page, or clears it when it
   *  is already selected. Zero-based index. Absent: a page is not clickable. */
  onSelectPage?: (index: number) => void;
  /** Report pages, drawn behind the widgets as decorative frames. Empty in freeform. */
  pages?: PageFrame[];
  /** Renders the inside of one page frame (header, empty state). Frames are decorative. */
  renderPage?: (page: PageFrame) => ReactNode;
  /** Empty slots of the active page layout, drawn like page frames: decorative, aria-hidden, not
   *  focusable, selectable or draggable. Empty or absent: none. */
  placeholders?: PlaceholderFrame[];
  /** Renders the inside of one empty slot. Frames are decorative. */
  renderPlaceholder?: (placeholder: PlaceholderFrame) => ReactNode;
  /** Changes whenever the space around the canvas changes (a pane opened or closed). The canvas fits
   *  its content again after the change. Not applied at mount. */
  refitKey?: string;
  /** Ask the canvas to bring one widget into view. A new `tick` is a new request, even for the same
   *  id. The canvas centres on the widget and never zooms in. A request present at mount is not
   *  replayed. */
  reveal?: { id: string; tick: number } | null;
}
