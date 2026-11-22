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

import type { WidgetModel, WidgetSize } from "./widget";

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
    const custom =
      widget.width !== undefined || widget.height !== undefined || widget.placement !== undefined;
    return widget.size === size && !custom
      ? widget
      : { ...widget, size, width: undefined, height: undefined, placement: undefined };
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
