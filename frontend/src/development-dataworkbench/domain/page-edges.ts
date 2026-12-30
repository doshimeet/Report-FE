// The header and the footer of the pages of a report (owner request 2026-12-29): four texts, one at each end of each.
// Every one is edited like any other text: its words, font, size, weight, slant, alignment and colour. One that was
// never changed keeps what a report always had: the product and the title above, the page number below.
// The canvas, Preview and every download draw them from here. Pure (R-28): no React, no DOM.

import type { ResolvedSectionStyle, SectionStyle } from "./widget-sections";

export const EDGE_SLOTS = ["headerStart", "headerEnd", "footerStart", "footerEnd"] as const;
export type EdgeSlot = (typeof EDGE_SLOTS)[number];

/** What the author chose. Absent fields keep the default; an empty text shows nothing. */
export type PageEdges = Partial<Record<EdgeSlot, { text?: string; style?: SectionStyle }>>;

export interface ResolvedEdge {
  /** The words as they are typed, with the marks for the page numbers. */
  text: string;
  /** Always shown after the words, whatever the author typed: the note on sample data (R-37). */
  note: string;
  style: ResolvedSectionStyle;
}
export type ResolvedEdges = Record<EdgeSlot, ResolvedEdge>;

/** Stand for the number of the page and for how many there are. */
export const PAGE_MARK = "{page}";
export const PAGES_MARK = "{pages}";
export const EDGE_MAX_LETTERS = 160;

/** The widths of the two texts of a header and of a footer, as shares: the title is longer than the name before it. */
export const EDGE_SHARES = { header: [0.4, 0.6], footer: [0.5, 0.5] } as const;
export type EdgePlace = keyof typeof EDGE_SHARES;
export const EDGE_PLACES: Record<EdgePlace, readonly [EdgeSlot, EdgeSlot]> = {
  header: ["headerStart", "headerEnd"],
  footer: ["footerStart", "footerEnd"],
};

/** The largest letters that fit: the header is 48 high, the footer 24. */
const MAX_SIZE: Record<EdgePlace, number> = { header: 28, footer: 16 };
export const placeOf = (slot: EdgeSlot): EdgePlace => (slot.startsWith("header") ? "header" : "footer");

const DEFAULT_STYLES: Record<EdgeSlot, ResolvedSectionStyle> = {
  headerStart: { size: 14, family: "sans", bold: true, italic: false, align: "start", color: "navy" },
  headerEnd: { size: 14, family: "sans", bold: false, italic: false, align: "end", color: "muted" },
  footerStart: { size: 12, family: "sans", bold: false, italic: false, align: "start", color: "muted" },
  footerEnd: { size: 12, family: "sans", bold: true, italic: false, align: "end", color: "muted" },
};

export function resolveEdges(
  chosen: PageEdges,
  defaults: { brand: string; title: string; page: string; sampleNote: string }
): ResolvedEdges {
  const texts: Record<EdgeSlot, string> = { headerStart: defaults.brand, headerEnd: defaults.title, footerStart: "", footerEnd: defaults.page };
  const one = (slot: EdgeSlot): ResolvedEdge => {
    const style = { ...DEFAULT_STYLES[slot], ...chosen[slot]?.style };
    return {
      text: chosen[slot]?.text ?? texts[slot],
      note: slot === "footerStart" ? defaults.sampleNote : "",
      style: { ...style, size: Math.min(style.size, MAX_SIZE[placeOf(slot)]) },
    };
  };
  return { headerStart: one("headerStart"), headerEnd: one("headerEnd"), footerStart: one("footerStart"), footerEnd: one("footerEnd") };
}

/** The words with the marks in place, for a file that counts its pages itself. */
export const edgeText = ({ text, note }: ResolvedEdge) => [text.trim(), note].filter(Boolean).join(" · ");

/** The words as a page shows them. */
export const edgeWords = (edge: ResolvedEdge, page: number, pages: number) =>
  edgeText(edge).replaceAll(PAGES_MARK, String(pages)).replaceAll(PAGE_MARK, String(page));

/** The part of the width a text has: all of it when the other one is empty, so it can stand in the middle of the page. */
export function edgeZones(place: EdgePlace, edges: ResolvedEdges): { slot: EdgeSlot; edge: ResolvedEdge; from: number; to: number }[] {
  const [start, end] = EDGE_PLACES[place];
  const share = EDGE_SHARES[place][0];
  const full = [start, end].filter((slot) => edgeText(edges[slot]) !== "");
  return full.map((slot) => ({
    slot,
    edge: edges[slot],
    from: full.length === 2 && slot === end ? share : 0,
    to: full.length === 2 && slot === start ? share : 1,
  }));
}
