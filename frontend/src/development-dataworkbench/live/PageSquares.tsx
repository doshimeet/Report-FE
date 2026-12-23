import { useEffect, useRef } from "react";

import { PICTURE_COLUMNS, PICTURE_ROWS, type Square } from "@/development-dataworkbench/domain/page-picture";

/** What a part of the page is doing. */
export type PartState = "waiting" | "making" | "done" | "failed";

const STEP = 10;
const GAP = 2.5;
/** How long the squares take to close up, once the report is there. PROPOSED (R-35). */
export const JOIN_MS = 900;
const FRAME_MS = 1000 / 30;
const STRENGTH = [0.09, 0.3, 0.5, 0.75, 1];

const ease = (t: number) => 1 - (1 - t) ** 3;

// A page of the report as squares, like the activity squares of GitHub (owner request 2026-12-22): a wave
// passes over the parts being made, each finished part keeps its picture, and at the end the squares close up
// into whole shapes. Decorative: the state of each part is said in words beside it. Drawn on one canvas, as a
// page has some 500 squares. With less motion asked for, it is drawn once for each change (R-20).
export function PageSquares({ squares, states, joining }: { squares: readonly Square[]; states: readonly PartState[]; joining: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const known = states.join();
  useEffect(() => {
    const element = canvas.current;
    const pen = element?.getContext("2d");
    if (!element || !pen) return;
    const parts = known.split(",") as PartState[];
    const at = new Map(squares.map((square) => [square.row * PICTURE_COLUMNS + square.column, square]));
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    element.width = PICTURE_COLUMNS * STEP * ratio;
    element.height = PICTURE_ROWS * STEP * ratio;
    const look = getComputedStyle(element);
    const [ink, wrong] = [look.color, look.getPropertyValue("--error").trim() || look.color];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const working = parts.includes("making") || parts.includes("waiting");
    const started = performance.now();
    let frame = 0;
    let drawn = 0;
    const paint = (now: number) => {
      const joined = joining ? (still ? 1 : ease(Math.min(1, (now - started) / JOIN_MS))) : 0;
      const gap = GAP * (1 - joined);
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, PICTURE_COLUMNS * STEP, PICTURE_ROWS * STEP);
      for (let row = 0; row < PICTURE_ROWS; row += 1)
        for (let column = 0; column < PICTURE_COLUMNS; column += 1) {
          const square = at.get(row * PICTURE_COLUMNS + column);
          const state = square ? parts[square.part] : undefined;
          const wave = still || joining || !working ? 0 : Math.max(0, Math.sin((column + row * 0.8) * 0.32 - now / 420)) ** 4;
          let strength = STRENGTH[0] * (1 - joined);
          if (square) {
            const full = STRENGTH[square.level];
            strength = state === "done" || state === "failed" || joining ? full : state === "making" ? full * (0.3 + 0.7 * wave) : 0.13 + 0.2 * wave;
          } else strength += 0.16 * wave;
          if (strength <= 0.002) continue;
          pen.globalAlpha = Math.min(1, strength);
          pen.fillStyle = state === "failed" ? wrong : ink;
          pen.beginPath();
          // Joined squares overlap by a hair, so no seam shows between two.
          const side = STEP - gap + joined * 0.4;
          pen.roundRect(column * STEP + gap / 2, row * STEP + gap / 2, side, side, 2 * (1 - joined));
          pen.fill();
        }
      return joining ? joined < 1 : working;
    };
    const next = (now: number) => {
      if (now - drawn < FRAME_MS) {
        frame = requestAnimationFrame(next);
        return;
      }
      drawn = now;
      if (paint(now)) frame = requestAnimationFrame(next);
    };
    if (still) paint(started);
    else frame = requestAnimationFrame(next);
    return () => cancelAnimationFrame(frame);
  }, [squares, known, joining]);
  return <canvas ref={canvas} aria-hidden data-page-squares={joining ? "joining" : "making"} className="block aspect-[20/26] w-full text-chosen" />;
}
