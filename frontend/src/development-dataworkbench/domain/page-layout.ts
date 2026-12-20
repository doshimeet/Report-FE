// Pure TypeScript: no React in the domain layer (R-28).
//
// A PAGE LAYOUT PRESET is a grid of slots for ONE page, written as rows of the three existing widget
// sizes (third, half, full of the 960px page). The presets below are PROPOSED (R-35). Which column
// and width combinations are valid is an open question in RULES.md (R-39): these are proposals, and
// no rule beyond them is invented here. Every row adds up to a full page row (3 thirds, 2 halves or
// 1 full), so the existing packer fills each row exactly.
//
// The active preset is report structure that outputs depend on, so it lives in the draft store, not
// the view store (R-30). Applying it rewrites widget SIZES only. Positions are never touched.

import { WIDGET_GAP, WIDGET_HEIGHT, isElement, type WidgetModel, type WidgetSize } from "./widget";

export const PAGE_LAYOUT_IDS = [
  "full",
  "two",
  "three",
  "hero-two",
  "hero-three",
  "grid-2x2",
  "grid-3x2",
  "two-three",
] as const;
export type PageLayoutId = (typeof PAGE_LAYOUT_IDS)[number];

export function isPageLayoutId(value: unknown): value is PageLayoutId {
  return PAGE_LAYOUT_IDS.some((id) => id === value);
}

export interface PageLayoutPreset {
  id: PageLayoutId;
  /** Rows of slot sizes, top to bottom, left to right. */
  rows: readonly (readonly WidgetSize[])[];
}

// PROPOSED presets (R-35). Display names come from the message catalogue (R-23).
export const PAGE_LAYOUTS: readonly PageLayoutPreset[] = [
  { id: "full", rows: [["full"]] },
  { id: "two", rows: [["half", "half"]] },
  { id: "three", rows: [["third", "third", "third"]] },
  { id: "hero-two", rows: [["full"], ["half", "half"]] },
  { id: "hero-three", rows: [["full"], ["third", "third", "third"]] },
  {
    id: "grid-2x2",
    rows: [
      ["half", "half"],
      ["half", "half"],
    ],
  },
  {
    id: "grid-3x2",
    rows: [
      ["third", "third", "third"],
      ["third", "third", "third"],
    ],
  },
  { id: "two-three", rows: [["half", "half"], ["third", "third", "third"]] },
];

export function getPageLayout(id: PageLayoutId | null): PageLayoutPreset | null {
  if (id === null) return null;
  return PAGE_LAYOUTS.find((preset) => preset.id === id) ?? null;
}

// PAGE ARRANGEMENTS (owner request 2026-12-12): how many widgets of one size a vertical page holds,
// and how they fit. The guided form asks for the widget size first, then offers the arrangements of
// that size. Each one fills the page exactly: the rows share its height, so the next widget starts
// the next page without a forced page break. PROPOSED (R-35).
export const PAGE_ARRANGEMENT_IDS = ["large-2", "large-3", "medium-4", "medium-6", "small-6", "small-9"] as const;
export type PageArrangementId = (typeof PAGE_ARRANGEMENT_IDS)[number];

export interface PageArrangement {
  id: PageArrangementId;
  size: WidgetSize;
  rows: number;
  /** Widgets side by side in each row. */
  across: number;
}

export const PAGE_ARRANGEMENTS: readonly PageArrangement[] = [
  { id: "large-2", size: "full", rows: 2, across: 1 },
  { id: "large-3", size: "full", rows: 3, across: 1 },
  { id: "medium-4", size: "half", rows: 2, across: 2 },
  { id: "medium-6", size: "half", rows: 3, across: 2 },
  { id: "small-6", size: "third", rows: 2, across: 3 },
  { id: "small-9", size: "third", rows: 3, across: 3 },
];
export const DEFAULT_ARRANGEMENT: PageArrangementId = "medium-4";

export function getArrangement(id: PageArrangementId): PageArrangement {
  const found = PAGE_ARRANGEMENTS.find((arrangement) => arrangement.id === id);
  if (!found) throw new Error(`Unknown page arrangement: ${id}`);
  return found;
}

export function arrangementCount(arrangement: PageArrangement): number {
  return arrangement.rows * arrangement.across;
}

/** The height of each widget, so the rows fill a vertical page: three default rows and their gaps. */
export function arrangementHeight(arrangement: PageArrangement): number {
  const page = 3 * WIDGET_HEIGHT + 2 * WIDGET_GAP;
  return Math.floor((page - (arrangement.rows - 1) * WIDGET_GAP) / arrangement.rows);
}

/** Gives every widget the arrangement's size. The rest, positions included, is kept. */
export function applyArrangement(widgets: WidgetModel[], arrangement: PageArrangement): WidgetModel[] {
  const height = arrangementHeight(arrangement);
  return widgets.map((widget) => ({
    ...widget,
    size: arrangement.size,
    width: undefined,
    height: height === WIDGET_HEIGHT ? undefined : height,
  }));
}

/** The slot sizes of one page in reading order. */
export function slotSizes(preset: PageLayoutPreset): WidgetSize[] {
  return preset.rows.flat();
}

export function slotCount(preset: PageLayoutPreset): number {
  return slotSizes(preset).length;
}

/** The size of slot `index`, cycling through the preset's slots (index mod slot count). */
export function sizeForSlot(preset: PageLayoutPreset, index: number): WidgetSize {
  const slots = slotSizes(preset);
  return slots[((index % slots.length) + slots.length) % slots.length];
}

/** Rewrites each widget's size from its slot, in the given (draft array) order. Everything else,
 *  positions included, is kept. Returns new objects only for widgets whose size changes. */
export function applyPresetSizes(
  widgets: WidgetModel[],
  preset: PageLayoutPreset
): WidgetModel[] {
  return widgets.map((widget, index) => {
    const size = sizeForSlot(preset, index);
    // An element keeps its height, which is its own and not the default of a widget.
    const height = isElement(widget.content.kind) ? widget.height : undefined;
    const custom = widget.width !== undefined || widget.height !== height;
    return widget.size === size && !custom
      ? widget
      : { ...widget, size, width: undefined, height };
  });
}

/** Sizes of the empty slots that complete the last page. With no widgets, one full page of slots.
 *  Placeholder k continues the slot sequence after the real widgets. */
export function placeholderSizes(
  preset: PageLayoutPreset,
  widgetCount: number
): WidgetSize[] {
  const count = slotCount(preset);
  const missing = widgetCount === 0 ? count : (count - (widgetCount % count)) % count;
  return Array.from({ length: missing }, (_, k) => sizeForSlot(preset, widgetCount + k));
}
