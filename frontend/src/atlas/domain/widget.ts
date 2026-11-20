// Pure TypeScript: no React in the domain layer (R-28).

export const WIDGET_KINDS = ["text", "bar", "scatter", "pie"] as const;
export type WidgetKind = (typeof WIDGET_KINDS)[number];

/** Widgets are a third, half or the full width of a page (R-17). */
export const WIDGET_SIZES = ["third", "half", "full"] as const;
export type WidgetSize = (typeof WIDGET_SIZES)[number];

export interface Point {
  x: number;
  y: number;
}

export interface CategoryDatum {
  label: string;
  value: number;
}

export interface ScatterDatum {
  label: string;
  x: number;
  y: number;
}

export type WidgetContent =
  | { kind: "text"; body: string }
  | { kind: "bar"; data: CategoryDatum[] }
  | { kind: "scatter"; data: ScatterDatum[] }
  | { kind: "pie"; data: CategoryDatum[] };

export interface WidgetModel {
  id: string;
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
}

/** The fields a user can edit from the properties panel. */
export type WidgetPatch = Partial<
  Pick<WidgetModel, "title" | "description" | "citation" | "size" | "content">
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

export function isWidgetKind(value: unknown): value is WidgetKind {
  return WIDGET_KINDS.some((kind) => kind === value);
}

export function isWidgetSize(value: unknown): value is WidgetSize {
  return WIDGET_SIZES.some((size) => size === value);
}

export function createWidgetId(): string {
  return crypto.randomUUID();
}
