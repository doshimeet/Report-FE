import type { CSSProperties } from "react";

import type { FontFamily, TextColor } from "@/development-dataworkbench/domain/rich-text";
import type { ResolvedSectionStyle, SectionId } from "@/development-dataworkbench/domain/widget-sections";

// How a widget section's formatting is drawn. Tokens only (R-34): colours and fonts are classes,
// size, weight, slant and alignment are inline values.
export const SECTION_COLOR_CLASS: Record<TextColor, string> = {
  ink: "text-ink",
  muted: "text-ink-muted",
  primary: "text-primary",
  // Navy is dark on a dark page.
  navy: "text-navy dark:text-ink-heading",
};
export const SECTION_SWATCH_CLASS: Record<TextColor, string> = {
  ink: "bg-ink",
  muted: "bg-ink-muted",
  primary: "bg-primary",
  navy: "bg-navy",
};
export const SECTION_FAMILY_CLASS: Record<FontFamily, string> = {
  sans: "font-sans",
  serif: "font-serif",
  mono: "font-mono",
};

export function sectionTextClass(style: ResolvedSectionStyle): string {
  return `${SECTION_COLOR_CLASS[style.color]} ${SECTION_FAMILY_CLASS[style.family]}`;
}

export function sectionTextStyle(id: SectionId, style: ResolvedSectionStyle): CSSProperties {
  return {
    fontSize: `${style.size}px`,
    // The source line was medium weight before sections existed; it keeps that when not bold.
    fontWeight: style.bold ? 700 : id === "source" ? 500 : 400,
    fontStyle: style.italic ? "italic" : "normal",
    textAlign: style.align,
  };
}
