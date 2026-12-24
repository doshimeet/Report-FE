"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode, type Ref } from "react";

import { WORLD, WORLD_FROM } from "@/development-dataworkbench/domain/electricity-access";
import { useMotionAllowed } from "@/development-dataworkbench/features/shell/use-reveal";
import { messages } from "@/development-dataworkbench/platform/messages";

import { Checked } from "./hero/HeroProducts";
import styles from "./proof-trace.module.css";

const m = messages.landing.proof;

const ZOOM = 1.5;
const GLIDE_MS = 1000;
const OPEN_MS = 650;
const TRAVEL_MS = 950;
const GLIDE_EASE = "cubic-bezier(.45, 0, .2, 1)";

// The last years of the series, as the source has them. The last one is the figure in the product.
const ROWS = WORLD.slice(-3).map((value, i) => ({ year: WORLD_FROM + WORLD.length - 3 + i, value }));
const FIGURE = `${WORLD[WORLD.length - 1]}%`;

type Phase = "before" | "make" | "look" | "press" | "open" | "trace" | "done";
type Point = { x: number; y: number };

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function centre(node: Element, within: Element): Point {
  const a = node.getBoundingClientRect();
  const b = within.getBoundingClientRect();
  return { x: a.left + a.width / 2 - b.left, y: a.top + a.height / 2 - b.top };
}

// The product: one sentence and its chart. Drawn twice, on the page and enlarged inside the magnifier;
// only the one on the page has a button.
function Product({ drawing, valueRef, onTrace }: { drawing: ReactNode; valueRef?: Ref<HTMLSpanElement>; onTrace?: () => void }) {
  const [before, after] = m.claim;
  const figure = (
    <>
      <span ref={valueRef}>{FIGURE}</span>
      <svg aria-hidden viewBox="0 0 16 12"><Checked x={0} y={0} color="currentColor" /></svg>
    </>
  );
  return (
    <div className={styles.card}>
      <p className={styles.claim}>
        {before}{" "}
        {onTrace ? (
          <button type="button" className={styles.number} aria-label={m.trace(FIGURE)} aria-controls="landing-proof-source" onClick={onTrace}>{figure}</button>
        ) : (
          <span className={styles.number}>{figure}</span>
        )}{" "}
        {after}
      </p>
      <div className={styles.chart}>{drawing}</div>
    </div>
  );
}

// One figure, traced to its source (owner request 2026-12-24). It plays once when it comes into view: the
// product is made, a magnifier finds the figure and presses it, the product moves over, its source opens
// beside it, and the figure travels across to its row. After that the magnifier follows the pointer, and selecting the figure traces it again. On the
// server and with less motion asked for, the finished picture is simply there.
export function ProofTrace({ drawing }: { drawing: ReactNode }) {
  const allowed = useMotionAllowed();
  const [played, setPhase] = useState<Phase>("before");
  const [hovering, setHovering] = useState(false);
  const [path, setPath] = useState("");
  const [opened, setOpened] = useState(false); // Once open, the source stays open.
  const phase = allowed ? played : "done";

  const figure = useRef<HTMLElement>(null);
  const product = useRef<HTMLDivElement>(null);
  const value = useRef<HTMLSpanElement>(null);
  const cell = useRef<HTMLSpanElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  const enlarged = useRef<HTMLDivElement>(null);
  const traveller = useRef<HTMLSpanElement>(null);
  const openedRef = useRef(false);
  const run = useRef(0); // The latest run; an older one stops at its next step.

  // Puts the magnifier's centre on a point of the product and lines up the enlarged copy under it.
  const place = useCallback((to: Point, from?: Point) => {
    if (!lens.current || !enlarged.current || !product.current) return;
    const r = lens.current.offsetWidth / 2;
    const glass = ({ x, y }: Point) => `translate(${x - r}px, ${y - r}px)`;
    const copy = ({ x, y }: Point) => `translate(${r - ZOOM * x}px, ${r - ZOOM * y}px) scale(${ZOOM})`;
    enlarged.current.style.width = `${product.current.offsetWidth}px`;
    lens.current.style.transform = glass(to);
    enlarged.current.style.transform = copy(to);
    if (!from) return;
    const timing = { duration: GLIDE_MS, easing: GLIDE_EASE };
    lens.current.animate({ transform: [glass(from), glass(to)] }, timing);
    enlarged.current.animate({ transform: [copy(from), copy(to)] }, timing);
  }, []);

  const trace = useCallback(async (mine: number) => {
    setPhase("press");
    await wait(280);
    if (run.current !== mine) return;
    if (!openedRef.current) {
      openedRef.current = true;
      setOpened(true);
      setPhase("open");
      await wait(OPEN_MS);
      // On a slow computer the cards may still be moving; the way to the source is measured once they stand still.
      const moving = [...(figure.current?.children ?? [])].flatMap((card) => card.getAnimations());
      await Promise.allSettled(moving.map((animation) => animation.finished));
    }
    if (run.current !== mine || !figure.current || !value.current || !cell.current || !traveller.current) return;
    const a = centre(value.current, figure.current);
    const b = centre(cell.current, figure.current);
    const bend = (b.x - a.x) * 0.5;
    const line = `M${a.x} ${a.y}C${a.x + bend} ${a.y} ${b.x - bend} ${b.y} ${b.x} ${b.y}`;
    setPath(line);
    setPhase("trace");
    const shrink = cell.current.offsetHeight / value.current.offsetHeight;
    traveller.current.style.offsetPath = `path("${line}")`;
    traveller.current.animate(
      [
        { offsetDistance: "0%", transform: "scale(1)", opacity: 1 },
        { offsetDistance: "100%", transform: `scale(${shrink})`, opacity: 1 },
      ],
      { duration: TRAVEL_MS, delay: 200, easing: GLIDE_EASE, fill: "backwards" }
    );
    await wait(TRAVEL_MS + 200);
    if (run.current === mine) setPhase("done");
  }, []);

  useEffect(() => {
    const node = product.current;
    if (!allowed || !node) return;
    const play = async () => {
      const mine = ++run.current;
      setPhase("make");
      await wait(1200);
      if (run.current !== mine || !value.current) return;
      place(centre(value.current, node), { x: node.offsetWidth * 0.8, y: node.offsetHeight * 0.85 });
      setPhase("look");
      await wait(GLIDE_MS + 600);
      if (run.current === mine) await trace(mine);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (run.current === 0) void play();
      },
      { threshold: 0.6 }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      run.current = 0;
    };
  }, [allowed, place, trace]);

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || !product.current || phase === "look" || phase === "press") return;
    const box = product.current.getBoundingClientRect();
    place({ x: event.clientX - box.left, y: event.clientY - box.top });
    setHovering(true);
  };

  const magnified = allowed && (phase === "look" || phase === "press" || (phase === "done" && hovering));

  return (
    <figure ref={figure} aria-label={m.example} className={styles.figure} data-phase={phase} data-open={!allowed || opened || undefined}>
      <div ref={product} className={styles.product} onPointerMove={follow} onPointerLeave={() => setHovering(false)}>
        <Product drawing={drawing} valueRef={value} onTrace={() => { if (allowed) void trace(++run.current); }} />
        <div ref={lens} aria-hidden className={styles.lens} data-shown={magnified || undefined}>
          <div className={styles.glass}>
            <div ref={enlarged} className={styles.enlarged}><Product drawing={drawing} /></div>
          </div>
        </div>
      </div>

      <div id="landing-proof-source" className={styles.source}>
        <dl>
          {m.fields.map(([name, text]) => (
            <div key={name}><dt>{name}</dt><dd>{text}</dd></div>
          ))}
        </dl>
        <table>
          <thead><tr><th scope="col">{m.period}</th><th scope="col">{m.value}</th></tr></thead>
          <tbody>
            {ROWS.map((row, i) => (
              <tr key={row.year} data-match={i === ROWS.length - 1 || undefined}>
                <th scope="row">{row.year}</th>
                <td><span ref={i === ROWS.length - 1 ? cell : undefined}>{row.value}%</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <svg aria-hidden className={styles.trail}><path d={path} pathLength={1} /></svg>
      <span ref={traveller} aria-hidden className={styles.traveller}>{FIGURE}</span>
    </figure>
  );
}
