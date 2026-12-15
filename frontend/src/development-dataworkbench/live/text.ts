// Text with numbers in it, as the API stores it and as the author types it.

import type { Mark, Piece } from "@/development-dataworkbench/services";

export function isMark(piece: Piece): piece is Mark {
  return "claim" in piece;
}

export function textOf(pieces: Piece[]): string {
  return pieces.map((piece) => (isMark(piece) ? piece.display : piece.text)).join("");
}

/**
 * The pieces of a text the author typed. A number that had a claim before keeps it, as long as it
 * is typed the same way. Any other number stays plain text, and the API counts it as not verified.
 * Numbers that look the same are given their claims in reading order, as the marks come.
 */
export function piecesOf(text: string, marks: Mark[]): Piece[] {
  const known = new Map<string, Mark[]>();
  for (const mark of marks) {
    const same = known.get(mark.display);
    if (same) same.push(mark);
    else known.set(mark.display, [mark]);
  }
  if (known.size === 0) return text ? [{ text }] : [];
  const shown = [...known.keys()]
    .sort((a, b) => b.length - a.length)
    .map((display) => display.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // Not inside a longer number or a word, and not after a minus sign, which makes it another number. A
  // range such as 1.20-1.50 still counts.
  const split = new RegExp(`(?<![\\w.,])(?<!(?:^|\\D)[-\\u2212])(${shown.join("|")})(?![\\w]|[.,]\\d)`);
  return text.split(split).flatMap((part, index): Piece[] => {
    if (index % 2 === 0) return part ? [{ text: part }] : [];
    const queue = known.get(part) as Mark[];
    return [queue.length > 1 ? (queue.shift() as Mark) : queue[0]];
  });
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
