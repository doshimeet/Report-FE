// Pure TypeScript: no React in the domain layer (R-28).
//
// Rich text: a widget's text as a list of sections (blocks). Each section has a type (heading,
// paragraph, list, quote) and its own formatting: size, font family, weight, slant, underline,
// alignment and colour. Formatting is per section, not per word: a section is the unit a person
// edits, moves and styles. Plain text only, never HTML (R-25). Data numbers typed here are plain text
// with no badge (R-03).

export const BLOCK_TYPES = ["heading1", "heading2", "paragraph", "bullets", "numbered", "quote"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

/** PROPOSED (R-34, R-35): Geist and Geist Mono are the app's fonts (owner choice 2026-12-15); the serif is the
 *  system serif (Georgia first), a deviation offered for long-form text. */
export const FONT_FAMILIES = ["sans", "serif", "mono"] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];

/** PROPOSED (R-35) size steps in px. */
export const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 40] as const;

export const TEXT_ALIGNS = ["start", "center", "end", "justify"] as const;
export type TextAlign = (typeof TEXT_ALIGNS)[number];

/** Colours are tokens only (R-34). */
export const TEXT_COLORS = ["ink", "muted", "primary", "navy"] as const;
export type TextColor = (typeof TEXT_COLORS)[number];

export interface BlockStyle {
  size: number;
  family: FontFamily;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: TextAlign;
  color: TextColor;
}

export interface TextBlock {
  id: string;
  type: BlockType;
  /** Plain text. In a list, each line is one item. */
  text: string;
  style: BlockStyle;
}

/** The look a section starts with, by type. A type change resets size and weight to these. */
export const TYPE_DEFAULTS: Record<BlockType, Pick<BlockStyle, "size" | "bold" | "italic" | "color">> = {
  heading1: { size: 24, bold: true, italic: false, color: "navy" },
  heading2: { size: 18, bold: true, italic: false, color: "ink" },
  paragraph: { size: 14, bold: false, italic: false, color: "ink" },
  bullets: { size: 14, bold: false, italic: false, color: "ink" },
  numbered: { size: 14, bold: false, italic: false, color: "ink" },
  quote: { size: 16, bold: false, italic: true, color: "muted" },
};

let counter = 0;
export function createBlockId(): string {
  counter += 1;
  return `block-${Date.now().toString(36)}-${counter}`;
}

export function createBlock(type: BlockType, text = ""): TextBlock {
  return {
    id: createBlockId(),
    type,
    text,
    style: { family: "sans", underline: false, align: "start", ...TYPE_DEFAULTS[type] },
  };
}

/** A section with a new type keeps its text, font, alignment and underline. */
export function withType(block: TextBlock, type: BlockType): TextBlock {
  return { ...block, type, style: { ...block.style, ...TYPE_DEFAULTS[type] } };
}

export function withStyle(block: TextBlock, patch: Partial<BlockStyle>): TextBlock {
  return { ...block, style: { ...block.style, ...patch } };
}

/** The next size step up or down from the current one. */
export function stepSize(size: number, direction: 1 | -1): number {
  if (direction === 1) return FONT_SIZES.find((s) => s > size) ?? FONT_SIZES[FONT_SIZES.length - 1];
  return [...FONT_SIZES].reverse().find((s) => s < size) ?? FONT_SIZES[0];
}

/** A list section's items: one per non-empty line. */
export function listItems(text: string): string[] {
  return text.split("\n").map((line) => line.trim()).filter((line) => line !== "");
}

/** Moves the section at `index` one step up (-1) or down (1). Clamps at the ends. */
export function moveBlock(blocks: readonly TextBlock[], index: number, direction: 1 | -1): TextBlock[] {
  const target = index + direction;
  if (target < 0 || target >= blocks.length) return [...blocks];
  const next = [...blocks];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** A copy of the section at `index`, inserted right after it, with a new id. */
export function duplicateBlock(blocks: readonly TextBlock[], index: number): TextBlock[] {
  const source = blocks[index];
  if (!source) return [...blocks];
  const next = [...blocks];
  next.splice(index + 1, 0, { ...source, id: createBlockId(), style: { ...source.style } });
  return next;
}
