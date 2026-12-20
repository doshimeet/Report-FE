// Pure TypeScript: no React, no strings (R-28, R-23).
//
// The elements of a widget in rows (owner request 2026-12-20): an element is under the one before it, or
// beside it in the same row. An element dropped on another goes above, below, left or right of it.

import { MAX_ELEMENTS, elementRoom, type ElementKind } from "./widget-structure";
import { MAX_WIDGET_HEIGHT, WIDGET_HEIGHT } from "./widget";

/** The most elements side by side in one row: the API's limit. */
export const MOST_BESIDE = 3;

export type Side = "above" | "below" | "left" | "right";

export interface Placed {
  /** In the same row as the element before it. */
  beside?: boolean | null;
}

/** The first and the last place of the row an element is in. */
export function rowOf(items: readonly Placed[], at: number): { start: number; end: number } {
  let start = at;
  while (start > 0 && items[start].beside) start -= 1;
  let end = at;
  while (end + 1 < items.length && items[end + 1].beside) end += 1;
  return { start, end };
}

/** The elements in their rows. */
export function rowsOf<T extends Placed>(items: readonly T[]): { item: T; at: number }[][] {
  const rows: { item: T; at: number }[][] = [];
  items.forEach((item, at) => {
    if (item.beside && rows.length > 0) rows[rows.length - 1].push({ item, at });
    else rows.push([{ item, at }]);
  });
  return rows;
}

/** Where a new element can go by the one at `at`. Above and below only for now (owner request 2026-12-20):
 *  `beside` lets left and right back in while its row has room. */
export function sidesOpen(items: readonly Placed[], at: number, beside = false): Side[] {
  const { start, end } = rowOf(items, at);
  return beside && end - start + 1 < MOST_BESIDE ? ["above", "below", "left", "right"] : ["above", "below"];
}

/** The elements with the one at `at` swapped with its neighbour. Both then have a row of their own. */
export function moveElement<T extends Placed>(items: readonly T[], at: number, direction: "up" | "down"): T[] {
  const other = direction === "up" ? at - 1 : at + 1;
  if (other < 0 || other >= items.length) return [...items];
  const next = [...items];
  next[at] = { ...items[other], beside: false };
  next[other] = { ...items[at], beside: false };
  if (next[at + 1]?.beside && at + 1 !== other) next[at + 1] = { ...next[at + 1], beside: false };
  if (next[other + 1]?.beside && other + 1 !== at) next[other + 1] = { ...next[other + 1], beside: false };
  return next;
}

/** The elements without the one at `at`. One beside it takes its place in the row. */
export function withoutElement<T extends Placed>(items: readonly T[], at: number): T[] {
  const next = items.filter((_, index) => index !== at);
  if (next[at]?.beside && !items[at].beside) next[at] = { ...next[at], beside: false };
  if (next[0]?.beside) next[0] = { ...next[0], beside: false };
  return next;
}

/** A widget holds no more elements. */
export const isFull = (items: readonly Placed[]) => items.length >= MAX_ELEMENTS;

/** The elements with `item` put on one side of the element at `at`. */
export function placeAt<T extends Placed>(items: readonly T[], item: T, at: number, side: Side): T[] {
  const { start, end } = rowOf(items, at);
  const next = [...items];
  if (side === "above") {
    next.splice(start, 0, { ...item, beside: false });
    next[start + 1] = { ...next[start + 1], beside: false };
  } else if (side === "below") {
    next.splice(end + 1, 0, { ...item, beside: false });
  } else if (side === "left") {
    next.splice(at, 0, { ...item, beside: items[at].beside ?? false });
    next[at + 1] = { ...next[at + 1], beside: true };
  } else {
    next.splice(at + 1, 0, { ...item, beside: true });
  }
  return next;
}

/** The height a widget needs for its rows: each row as high as its highest element, under its title. */
export function rowsHeight(items: readonly (Placed & { kind: ElementKind })[]): number {
  const wanted = 130 + rowsOf(items).reduce((sum, row) => sum + Math.max(...row.map(({ item }) => elementRoom(item.kind))), 0);
  return Math.min(MAX_WIDGET_HEIGHT, Math.max(WIDGET_HEIGHT, wanted));
}
