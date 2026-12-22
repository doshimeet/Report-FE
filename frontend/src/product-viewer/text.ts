// Text with numbers in it, as the API stores it: the half that reads it. Typing is in live/text.ts.

import type { Mark, Piece } from "@/development-dataworkbench/services";

export function isMark(piece: Piece): piece is Mark {
  return "claim" in piece;
}

export function textOf(pieces: Piece[]): string {
  return pieces.map((piece) => (isMark(piece) ? piece.display : piece.text)).join("");
}

// A number typed into text, as the API counts it. A year on its own is not one.
const TYPED = new RegExp("(?<![A-Za-z0-9.,])(?<![A-Za-z]-)\\d+(?:,\\d{3})*(?:\\.\\d+)?(?![A-Za-z\\d])", "g");
const YEAR = /^(?:18|19|20)\d\d$/;

/** The numbers in indicator names, such as the 2.15 of a poverty line. The API lets them through. */
export const inNames = (names: string[]) =>
  new Set(names.flatMap((name) => [...name.matchAll(TYPED)].map((found) => found[0])));

/**
 * A plain text cut where a number without a claim sits: text, number, text, number, and so on. A number
 * of an indicator name is part of the name.
 */
export function typedNumbers(text: string, named: ReadonlySet<string> = new Set()): string[] {
  const parts: string[] = [];
  let from = 0;
  for (const match of text.matchAll(TYPED)) {
    if (YEAR.test(match[0]) || named.has(match[0])) continue;
    parts.push(text.slice(from, match.index), match[0]);
    from = (match.index ?? 0) + match[0].length;
  }
  parts.push(text.slice(from));
  return parts;
}
