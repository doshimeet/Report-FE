// Pure TypeScript: no React in the domain layer (R-28).
//
// Widget sections (owner request 2026-12-11, Canva-style editing): every widget is made of the same
// four parts, in an order the person can change:
//   title        the widget's heading
//   description  the line under it
//   content      the chart, table, figures or text itself
//   source       the citation (R-10)
// Each part except the content can be removed (and restored), and each text part has its own
// formatting: size, font, weight, slant, alignment and colour. Colours are tokens only (R-34); the
// fonts and size steps are the rich-text ones. Sections are presentation: changing them never
// touches the data, and the content stays.

import {
  FONT_SIZES,
  type FontFamily,
  type TextAlign,
  type TextColor,
} from "./rich-text";

export const SECTION_IDS = ["title", "description", "content", "source"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/** The formatting of one text section. Absent fields take the section's default. */
export interface SectionStyle {
  size?: number;
  family?: FontFamily;
  bold?: boolean;
  italic?: boolean;
  align?: TextAlign;
  color?: TextColor;
}

export type ResolvedSectionStyle = Required<SectionStyle>;

/** What a widget keeps about its sections. Absent: the default order, nothing removed, no styles. */
export interface WidgetSections {
  order?: SectionId[];
  removed?: SectionId[];
  styles?: Partial<Record<SectionId, SectionStyle>>;
}

/** The look each text section starts with (the card's look before this feature). PROPOSED (R-35). */
export const SECTION_DEFAULTS: Record<SectionId, ResolvedSectionStyle> = {
  // Used only when the content is plain text (a Text widget): its body. 14px, the size of every widget's
  // body text, so all widgets read the same (owner request 2026-12-14). It was 16px.
  content: { size: 14, family: "sans", bold: false, italic: false, align: "start", color: "ink" },
  title: { size: 14, family: "sans", bold: true, italic: false, align: "start", color: "ink" },
  description: { size: 14, family: "sans", bold: false, italic: false, align: "start", color: "muted" },
  source: { size: 12, family: "sans", bold: false, italic: false, align: "center", color: "muted" },
};

/** The content is the widget itself: it can move, but not be removed or given text formatting. */
export function isTextSection(id: SectionId): id is Exclude<SectionId, "content"> {
  return id !== "content";
}

export function canRemoveSection(id: SectionId): boolean {
  return id !== "content";
}

export function isSectionId(value: unknown): value is SectionId {
  return typeof value === "string" && (SECTION_IDS as readonly string[]).includes(value);
}

/** Every section, in the widget's order. Unknown ids are dropped and missing ones appended. */
export function sectionOrder(sections: WidgetSections | undefined): SectionId[] {
  const saved = (sections?.order ?? []).filter(isSectionId);
  const unique = saved.filter((id, i) => saved.indexOf(id) === i);
  return [...unique, ...SECTION_IDS.filter((id) => !unique.includes(id))];
}

export function isSectionRemoved(sections: WidgetSections | undefined, id: SectionId): boolean {
  return canRemoveSection(id) && (sections?.removed ?? []).includes(id);
}

/** The sections that show, in order. */
export function visibleSections(sections: WidgetSections | undefined): SectionId[] {
  return sectionOrder(sections).filter((id) => !isSectionRemoved(sections, id));
}

export function resolvedSectionStyle(
  sections: WidgetSections | undefined,
  id: SectionId,
): ResolvedSectionStyle {
  return { ...SECTION_DEFAULTS[id], ...(sections?.styles?.[id] ?? {}) };
}

/**
 * Moves a section one place among the visible ones. Returns null when it is already at that end.
 * Removed sections keep their place in the stored order.
 */
export function moveSection(
  sections: WidgetSections | undefined,
  id: SectionId,
  direction: "up" | "down",
): WidgetSections | null {
  const order = sectionOrder(sections);
  const visible = visibleSections(sections);
  const at = visible.indexOf(id);
  const swapWith = visible[direction === "up" ? at - 1 : at + 1];
  if (at < 0 || swapWith === undefined) return null;
  const next = [...order];
  const a = next.indexOf(id);
  const b = next.indexOf(swapWith);
  [next[a], next[b]] = [next[b], next[a]];
  return { ...sections, order: next };
}

export function setSectionRemoved(
  sections: WidgetSections | undefined,
  id: SectionId,
  removed: boolean,
): WidgetSections {
  if (!canRemoveSection(id)) return { ...sections };
  const rest = (sections?.removed ?? []).filter((r) => r !== id);
  return { ...sections, removed: removed ? [...rest, id] : rest };
}

export function setSectionStyle(
  sections: WidgetSections | undefined,
  id: SectionId,
  patch: SectionStyle,
): WidgetSections {
  const styles = { ...(sections?.styles ?? {}) };
  styles[id] = { ...(styles[id] ?? {}), ...patch };
  return { ...sections, styles };
}

/** The next size step up or down (the rich-text steps), clamped at the ends. */
export function stepSectionSize(size: number, direction: 1 | -1): number {
  const steps = [...FONT_SIZES];
  if (direction === 1) return steps.find((s) => s > size) ?? steps[steps.length - 1];
  return [...steps].reverse().find((s) => s < size) ?? steps[0];
}
