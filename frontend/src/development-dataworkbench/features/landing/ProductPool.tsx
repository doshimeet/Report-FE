"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { WidgetDrawing } from "@/development-dataworkbench/features/editor/PageThumbnail";
import { useMotionAllowed } from "@/development-dataworkbench/features/shell/use-reveal";
import { messages } from "@/development-dataworkbench/platform/messages";

import { Choices } from "./Choices";
import { WORLD_LAND_ROWS } from "./hero/hero-map-data";
import styles from "./product-pool.module.css";
import { useSeen } from "./use-seen";

const m = messages.landing.pages;

type Box = readonly [x: number, y: number, w: number, h: number];
export type Layout = "freeform" | "pages" | "dashboard";
// On the canvas a product is a bare text, map or chart first ("float"), then a widget ("widgets").
type Stage = "float" | "widgets" | "pages" | "dashboard";

// The picture is drawn on a sheet of 600 by 440.
const W = 600;
const H = 440;
const PAD = 9;

const LAYOUTS: readonly Layout[] = ["freeform", "pages", "dashboard"];
const layoutOf = (stage: Stage): Layout => (stage === "float" || stage === "widgets" ? "freeform" : stage);

/** What follows each stage while it plays by itself, and after how long. PROPOSED (R-35). */
const NEXT: Partial<Record<Stage, readonly [Stage, number]>> = {
  float: ["widgets", 2600],
  widgets: ["pages", 2000],
  pages: ["dashboard", 3200],
};

const FRAMES: readonly { layout: Layout; box: Box }[] = [
  { layout: "pages", box: [20, 31, 270, 378] },
  { layout: "pages", box: [310, 31, 270, 378] },
  { layout: "dashboard", box: [4, 12, 592, 416] },
];

// Every other dot of the land, so the map stays light.
const LAND = WORLD_LAND_ROWS.flatMap((row, r) =>
  r % 2 ? [] : [...row].flatMap((cell, c) => (cell === "#" && c % 2 === 0 ? [`M${c} ${r}h0`] : []))
).join("");

function TextDrawing() {
  return (
    <svg viewBox="0 0 228 52" preserveAspectRatio="xMinYMid meet">
      <text y={14} fontSize={15} fontWeight={700} fill="var(--ink-heading)">{m.textTitle}</text>
      {m.textLines.map((line, i) => <text key={line} y={32 + i * 15} fontSize={11} fill="var(--ink-muted)">{line}</text>)}
    </svg>
  );
}

function MapDrawing() {
  return (
    <svg viewBox="0 0 228 112" preserveAspectRatio="xMidYMid meet">
      <text y={9} fontSize={10.5} fontWeight={700} fill="var(--ink-heading)">{m.mapTitle}</text>
      <path d={LAND} transform="translate(2 20) scale(1.74)" fill="none" stroke="var(--chart-1)" strokeWidth={1.45} strokeLinecap="round" />
    </svg>
  );
}

// `size` is what the drawing is made for; in each layout it scales into its box.
const drawn = (kind: "bar" | "line" | "pie" | "stat" | "datatable", [w, h]: readonly [number, number]) => (
  <WidgetDrawing kind={kind} w={w - 2 * PAD} h={h - 2 * PAD} />
);
const TILES: readonly { id: string; drawing: ReactNode; places: Record<Layout, Box> }[] = [
  { id: "text", drawing: <TextDrawing />, places: { freeform: [28, 36, 206, 59], pages: [32, 43, 246, 70], dashboard: [16, 24, 568, 70] } },
  { id: "map", drawing: <MapDrawing />, places: { freeform: [326, 22, 226, 119], pages: [32, 125, 246, 130], dashboard: [16, 106, 378, 186] } },
  { id: "pie", drawing: drawn("pie", [117, 110]), places: { freeform: [52, 128, 117, 110], pages: [322, 185, 117, 110], dashboard: [16, 304, 119, 112] } },
  { id: "line", drawing: drawn("line", [246, 130]), places: { freeform: [206, 166, 218, 115], pages: [322, 43, 246, 130], dashboard: [406, 106, 178, 87] } },
  { id: "stat", drawing: drawn("stat", [117, 110]), places: { freeform: [462, 176, 112, 105], pages: [451, 185, 117, 110], dashboard: [147, 304, 119, 112] } },
  { id: "bar", drawing: drawn("bar", [246, 130]), places: { freeform: [66, 296, 218, 115], pages: [32, 267, 246, 130], dashboard: [406, 205, 178, 87] } },
  { id: "table", drawing: drawn("datatable", [246, 90]), places: { freeform: [330, 320, 230, 84], pages: [322, 307, 246, 90], dashboard: [278, 304, 306, 112] } },
];

const placed = ([x, y, w, h]: Box): CSSProperties => ({
  left: `${(x / W) * 100}%`,
  top: `${(y / H) * 100}%`,
  width: `${(w / W) * 100}%`,
  height: `${(h / H) * 100}%`,
});

// Products float over the canvas, become widgets, and come together as pages and then as a dashboard (owner
// request 2026-12-24). It plays once when it comes into view; choosing a layout takes over from it. With
// less motion asked for, the pages show and a chosen layout is simply there.
export function ProductPool({ onLayout }: { onLayout: (layout: Layout) => void }) {
  const allowed = useMotionAllowed();
  const [stage, setStage] = useState<Stage | null>(null);
  const [auto, setAuto] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  const seen = useSeen(ref, allowed);
  const now: Stage = stage ?? (allowed ? "float" : "pages");
  const layout = layoutOf(now);

  useEffect(() => onLayout(layout), [layout, onLayout]);

  useEffect(() => {
    const next = NEXT[now];
    if (!allowed || !auto || !seen || !next) return;
    const timer = setTimeout(() => setStage(next[0]), next[1]);
    return () => clearTimeout(timer);
  }, [allowed, auto, seen, now]);

  return (
    <figure aria-label={m.example} className={styles.figure}>
      <Choices
        label={m.layoutsLabel}
        options={LAYOUTS.map((one) => [one, m.layouts[one]] as const)}
        value={layout}
        onChoose={(one) => {
          setAuto(false);
          setStage(one === "freeform" ? "widgets" : one);
        }}
      />
      <div ref={ref} aria-hidden className={styles.stage} data-stage={now} data-layout={layout} data-still={!seen || undefined}>
        <div className={styles.canvas} />
        {FRAMES.map(({ layout: one, box }) => (
          <div key={box.join()} className={styles.frame} style={placed(box)} data-shown={layout === one || undefined} />
        ))}
        {TILES.map(({ id, drawing, places }, i) => (
          <div key={id} className={styles.tile} style={{ ...placed(places[layout]), "--i": i } as CSSProperties}>
            <div className={styles.sway}><div className={styles.card}>{drawing}</div></div>
          </div>
        ))}
      </div>
    </figure>
  );
}
