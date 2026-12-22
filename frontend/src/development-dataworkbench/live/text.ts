// Text with numbers in it, as the author types it. Reading it is the viewer's (product-viewer/text.ts).

import type { Mark, Piece } from "@/development-dataworkbench/services";

export { inNames, isMark, textOf, typedNumbers } from "@/product-viewer/text";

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
