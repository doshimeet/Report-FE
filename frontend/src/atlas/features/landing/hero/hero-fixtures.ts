// DECORATIVE SHAPE DATA (R-37): the hero illustration draws shapes only. It renders no text and no
// numbers, so none of these values is data, a claim or a verdict. They are fractions and relative
// heights that give each chart its silhouette. Nothing here is production data.

/** Descending bar heights, 0 to 1 of the plot height. */
export const BAR_HEIGHTS = [0.92, 0.74, 0.58, 0.42, 0.28];

/** Pie slice shares, in order. They sum to 1. */
export const PIE_SHARES = [0.3, 0.24, 0.18, 0.16, 0.12];

/** Donut slice shares. They sum to 1. */
export const DONUT_SHARES = [0.38, 0.27, 0.2, 0.15];

/** Two line series, 0 to 1 of the plot height (1 is the top). */
export const LINE_A = [0.3, 0.45, 0.38, 0.62, 0.55, 0.82];
export const LINE_B = [0.55, 0.5, 0.64, 0.48, 0.7, 0.6];

/** Area series, back and front. */
export const AREA_BACK = [0.5, 0.68, 0.58, 0.8, 0.72, 0.9];
export const AREA_FRONT = [0.25, 0.4, 0.3, 0.5, 0.42, 0.58];

/** Stacked bars: three segment heights per bar, as shares of the full bar. */
export const STACKS = [
  [0.4, 0.3, 0.3],
  [0.3, 0.4, 0.3],
  [0.5, 0.2, 0.3],
  [0.35, 0.35, 0.3],
  [0.45, 0.25, 0.3],
];
export const STACK_TOTALS = [0.95, 0.75, 0.88, 0.62, 0.8];

/** Horizontal bar lengths, 0 to 1. */
export const HBAR_LENGTHS = [0.95, 0.78, 0.62, 0.45, 0.3];

/** Bubbles: x, y (0 to 1 of the plot) and radius in plot units. */
export const BUBBLES = [
  { x: 0.14, y: 0.7, r: 7 },
  { x: 0.3, y: 0.4, r: 11 },
  { x: 0.5, y: 0.62, r: 6 },
  { x: 0.64, y: 0.25, r: 9 },
  { x: 0.82, y: 0.55, r: 13 },
  { x: 0.4, y: 0.85, r: 4 },
];

/** Radar spoke lengths, 0 to 1. */
export const RADAR = [0.9, 0.62, 0.78, 0.5, 0.7];

/** Gauge fill, 0 to 1 of the half circle. */
export const GAUGE = 0.7;

/** Heat grid: one intensity (0 to 1) per cell, rows of seven. */
export const HEAT = [
  [0.2, 0.35, 0.5, 0.8, 0.6, 0.3, 0.15],
  [0.3, 0.6, 0.9, 0.7, 0.45, 0.25, 0.4],
  [0.15, 0.4, 0.65, 1, 0.8, 0.5, 0.2],
  [0.1, 0.25, 0.45, 0.6, 0.35, 0.2, 0.1],
];

/** Block map: x, y, width, height in a 100 by 60 box. */
export const BLOCKS = [
  { x: 0, y: 0, w: 46, h: 36 },
  { x: 48, y: 0, w: 52, h: 22 },
  { x: 48, y: 24, w: 26, h: 36 },
  { x: 76, y: 24, w: 24, h: 17 },
  { x: 76, y: 43, w: 24, h: 17 },
  { x: 0, y: 38, w: 46, h: 22 },
];

/** Skeleton text lines: widths as a share of the tile. */
export const TEXT_LINES_FULL = [1, 0.92, 0.97, 0.6];
export const TEXT_LINES_HALF = [1, 0.9, 0.96, 0.82, 0.55];

// Legacy type, used only by the unmounted HeroPopover.tsx. Delete both together (owner decision).
export interface HeroClaim {
  id: string;
  value: number;
  economy: string;
  year: number;
  verdict: import("@/components/ui/claim-value").ClaimVerdict;
}
