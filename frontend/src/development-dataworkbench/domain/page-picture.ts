// Pure TypeScript: no React, no strings (R-28).
//
// A page of a report as a grid of small squares (owner request 2026-12-22): each part of the page has its
// place on the grid, and its squares are darker or lighter so that they draw what the part is, such as bars or
// lines of text. The numbers are PROPOSED (R-35).

import { MAX_WIDGET_HEIGHT, WIDGET_GAP, type WidgetSize } from "./widget";
import type { ElementKind } from "./widget-structure";

export const PICTURE_COLUMNS = 20;
export const PICTURE_ROWS = 26;

/** One square: how dark it is, from 1 to 4, and the part of the page it belongs to. */
export interface Square {
  column: number;
  row: number;
  level: number;
  part: number;
}

/** What is drawn: a widget, or a section when it has no size. */
export interface PicturePart {
  kinds?: readonly ElementKind[];
  size?: WidgetSize;
  /** In canvas units. */
  height: number;
}

/** The columns of the grid a part takes, the gap beside it not counted. */
const WIDTH: Record<WidgetSize, number> = { third: 5, half: 8, full: 18 };
const HEIGHTS = [3, 5, 4, 6, 7, 5, 8, 6];
const LINE = [4, 3, 3, 2, 3, 1, 2, 0];

/** How dark one square of an element is. 0 leaves it empty. */
function levelIn(kind: ElementKind, x: number, y: number, width: number, height: number): number {
  const up = height - 1 - y;
  if (kind === "text") return y % 2 === 1 ? 0 : y >= height - 1 && x > width * 0.6 ? 0 : 1;
  if (kind === "stat" || kind === "stats") return y === 0 || y > 2 ? 0 : (x % 5) < 3 ? 4 : 0;
  if (kind === "datatable") return y === 0 ? 3 : y % 2 === 1 ? 1 : 2;
  if (kind === "map") {
    const [dx, dy] = [(x + 0.5) / width - 0.5, (y + 0.5) / height - 0.5];
    return dx * dx + dy * dy > 0.24 ? 0 : 1 + ((x * 7 + y * 5 + x * y) % 4);
  }
  if (kind === "pie") {
    // Drawn round, whatever the width of the part.
    const radius = Math.min(width, height) / 2;
    const [dx, dy] = [x + 0.5 - width / 2, y + 0.5 - height / 2];
    return dx * dx + dy * dy > radius * radius ? 0 : dx > 0 && dy < 0 ? 4 : dx > 0 ? 2 : 3;
  }
  if (kind === "scatter") return (x * 5 + y * 3 + x * y) % 7 === 0 && Math.abs(up / height - x / width) < 0.45 ? 4 : 0;
  if (kind === "image") return up <= Math.min(x, width - 1 - x) ? 3 : 1;
  if (kind === "line" || kind === "area") {
    const at = Math.min(height - 1, Math.round((LINE[Math.floor((x / width) * LINE.length)] / 4) * (height - 1)));
    return up === height - 1 - at ? 4 : kind === "area" && up < height - 1 - at ? 2 : 0;
  }
  const bar = Math.max(1, Math.round((HEIGHTS[Math.floor(x / 2) % HEIGHTS.length] / 8) * height));
  return x % 2 === 0 && up < bar ? 3 : 0;
}

/** The squares of one part: its elements are drawn above one another, with an empty row between two. */
function draw(part: number, kinds: readonly ElementKind[], left: number, top: number, width: number, height: number): Square[] {
  const squares: Square[] = [];
  const each = Math.max(1, Math.floor((height - (kinds.length - 1)) / kinds.length));
  kinds.forEach((kind, at) => {
    const from = top + at * (each + 1);
    for (let y = 0; y < each && from + y < top + height; y += 1)
      for (let x = 0; x < width; x += 1) {
        const level = levelIn(kind, x, y, width, each);
        if (level > 0) squares.push({ column: left + x, row: from + y, level, part });
      }
  });
  return squares;
}

/** The squares of a section: a dark heading over lines of text. */
function drawSection(part: number, top: number, height: number): Square[] {
  const heading = 6 + ((part * 3) % 4);
  const squares: Square[] = Array.from({ length: heading }, (_, x) => ({ column: 1 + x, row: top, level: 4, part }));
  for (let y = 2; y < Math.max(3, height); y += 2) {
    const width = y + 2 >= height ? 11 : 18;
    for (let x = 0; x < width; x += 1) squares.push({ column: 1 + x, row: top + y, level: 1, part });
  }
  return squares;
}

/** A page with its sections and widgets as high as they are on it: rows are filled from left to right. */
export function pagePicture(parts: readonly PicturePart[]): Square[] {
  const rows: { parts: number[]; height: number }[] = [];
  let used = 0;
  parts.forEach(({ size, height }, index) => {
    const width = size ? WIDTH[size] : PICTURE_COLUMNS;
    const row = rows.at(-1);
    if (row && used + 1 + width <= PICTURE_COLUMNS - 2 + (size === "third" ? 1 : 0)) {
      row.parts.push(index);
      row.height = Math.max(row.height, height);
      used += 1 + width;
    } else {
      rows.push({ parts: [index], height });
      used = width;
    }
  });
  const share = (PICTURE_ROWS - 1) / (MAX_WIDGET_HEIGHT + WIDGET_GAP);
  let down = 0;
  return rows
    .flatMap((row) => {
      const top = 1 + Math.round(down * share);
      down += row.height + WIDGET_GAP;
      const height = Math.max(2, Math.round(down * share) - top);
      let left = 1;
      return row.parts.flatMap((index) => {
        const { kinds, size } = parts[index];
        if (!size || !kinds) return drawSection(index, top, height);
        const width = size === "half" && left > 1 ? PICTURE_COLUMNS - 1 - left : WIDTH[size];
        const squares = draw(index, kinds.slice(0, 3), left, top, width, height);
        left += WIDTH[size] + 1;
        return squares;
      });
    })
    .filter((square) => square.column < PICTURE_COLUMNS && square.row < PICTURE_ROWS);
}
