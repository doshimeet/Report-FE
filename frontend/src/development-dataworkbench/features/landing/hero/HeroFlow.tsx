import type { ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";

import { Checked, HeroProducts } from "./HeroProducts";
import styles from "./hero-flow.module.css";

const m = messages.landing.flow;

const X = 360; // Everything hangs on one line down the middle of the 720 wide drawing.
const SIZE = 168; // A glass layer's side, before it is laid flat.
const HALF = SIZE / 2;
const DEPTH = 13;
const LAYERS = [372, 440, 508] as const;

// Draws flat artwork as if it lay on a table seen from a corner.
function Flat({ y, children }: { y: number; children: ReactNode }) {
  return <g transform={`matrix(1 .5 -1 .5 ${X} ${y})`}>{children}</g>;
}

function Layer({ index, face, side, rim, children }: { index: number; face: string; side: string; rim: string; children: ReactNode }) {
  const y = LAYERS[index];
  const tile = { x: -HALF, y: -HALF, width: SIZE, height: SIZE, rx: 16 };
  return (
    <>
      {Array.from({ length: DEPTH }, (_, i) => (
        <Flat key={i} y={y + DEPTH - i}><rect {...tile} fill={side} /></Flat>
      ))}
      <Flat y={y}>
        <rect {...tile} fill={face} stroke={rim} />
        {children}
        <rect {...tile} className={styles.glow} style={{ animationDelay: `${(index * 2.2 - 6.6).toFixed(1)}s` }} fill="rgba(62,178,245,.2)" stroke="#35b1f5" strokeWidth={3} />
      </Flat>
    </>
  );
}

// A line with numbers running along it.
function Flow({ from, to }: { from: number; to: number }) {
  const d = `M${X} ${from}V${to}`;
  return (
    <>
      <path d={d} stroke="#8cc6ec" strokeWidth={1.5} />
      <path d={d} className={styles.pulse} stroke="var(--hero-blue)" strokeWidth={2.6} strokeLinecap="round" pathLength={100} strokeDasharray="9 41" />
    </>
  );
}

// Light falling from one layer to the next.
function Beams({ y }: { y: number }) {
  return [-HALF, 0, HALF].map((dx, i) => (
    <path key={dx} className={styles.beam} style={{ animationDelay: `${i * 0.4}s` }} d={`M${X + dx} ${y + (dx ? HALF / 2 : HALF)}v${dx ? 60 : 46}`} stroke="#4fb5ee" strokeWidth={2} strokeDasharray="3 5" />
  ));
}

const CREATED = [
  { x: -72, y: -72, w: 144, h: 24, fill: "#0071bc" },
  { x: -72, y: -40, w: 84, h: 62, fill: "#b7daf0" },
  { x: 20, y: -40, w: 52, h: 62, fill: "#d7eaf6" },
  { x: -72, y: 30, w: 66, h: 42, fill: "#d7eaf6" },
  { x: 2, y: 30, w: 70, h: 42, fill: "#8cc4e8" },
] as const;

// The landing hero's picture (owner's choice 2026-12-15, "A, glass tower", from
// design/hero-workbench-samples.html): the world's data goes to a data source, through the
// Workbench, which gathers, checks and creates, and comes out as a product that keeps changing.
// One drawing, 720 by 844, so it scales as a whole. Screen readers get one description.
export function HeroFlow() {
  return (
    <div className={styles.stage}>
      <svg viewBox="0 0 720 844" className={styles.picture} role="img" aria-label={m.description}>
        <defs>
          <radialGradient id="hero-halo"><stop offset="0" stopColor="#0071bc" stopOpacity={0.26} /><stop offset="1" stopColor="#0071bc" stopOpacity={0} /></radialGradient>
          <linearGradient id="hero-lid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0a86d8" /><stop offset="1" stopColor="#064a82" /></linearGradient>
          <linearGradient id="hero-scale"><stop offset="0" stopColor="#1f6299" /><stop offset=".55" stopColor="#4fa9e6" /><stop offset="1" stopColor="#f2f9ff" /></linearGradient>
          <filter id="hero-card-shadow" x="-30%" y="-60%" width="160%" height="320%"><feDropShadow dx="0" dy="12" stdDeviation="12" floodColor="#003c6e" floodOpacity=".13" /></filter>
        </defs>

        <ellipse cx={X} cy={452} rx={290} ry={190} fill="url(#hero-halo)" />

        <Flow from={190} to={214} />
        <image href="/hero/data-globe.webp" x={X - 103.2} y={0.8} width={206.4} height={206.4} />
        <g className={styles.wide}>
          <text x={474} y={90} className={styles.quiet} fontSize={12}>{m.scaleTitle}</text>
          <rect x={474} y={101} width={96} height={6} rx={3} fill="url(#hero-scale)" stroke="#e3e3e3" strokeWidth={0.6} />
          <text x={474} y={125} className={styles.quiet} fontSize={12}>{m.scaleNote}</text>
        </g>

        <Flow from={256} to={LAYERS[0] - 78} />
        <g transform={`translate(${X - 75} 214)`}>
          <rect width={150} height={42} rx={10} fill="var(--hero-card)" stroke="var(--hero-line)" filter="url(#hero-card-shadow)" />
          <g transform="translate(14 10)" fill="none" stroke="var(--hero-blue)" strokeWidth={1.4}>
            <ellipse cx={11} cy={5} rx={7.5} ry={3} />
            <path d="M3.5 5v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V5M3.5 11c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3" />
          </g>
          <text x={46} y={26.5} className={styles.strong} fontSize={15}>{m.source}</text>
        </g>

        <Flow from={594} to={634} />
        <Layer index={2} face="rgba(255,255,255,.94)" side="#bcd9ec" rim="#9ccbe8">
          {CREATED.map(({ x, y, w, h, fill }) => <rect key={`${x},${y}`} x={x} y={y} width={w} height={h} rx={5} fill={fill} />)}
        </Layer>
        <Beams y={LAYERS[1]} />
        <Layer index={1} face="rgba(20,132,204,.9)" side="rgba(6,84,143,.95)" rim="#8fd0f5">
          {Array.from({ length: 16 }, (_, i) => {
            const x = -74 + (i % 4) * 38;
            const y = -74 + Math.floor(i / 4) * 38;
            return (
              <g key={i}>
                <rect x={x} y={y} width={34} height={34} rx={7} fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.4)" strokeWidth={0.8} />
                <g transform={`translate(${x + 17} ${y + 17}) rotate(-45) scale(1 1.8)`}>
                  <g className={styles.tick} style={{ animationDelay: `${(i * 0.07).toFixed(2)}s` }}><Checked x={-11} y={-8} scale={1.4} color="#fff" /></g>
                </g>
              </g>
            );
          })}
        </Layer>
        <Beams y={LAYERS[0]} />
        <Layer index={0} face="url(#hero-lid)" side="#04305a" rim="#5ab4ea">
          {[-56, -28, 0, 28, 56].map((n) => <path key={n} d={`M${n} ${-HALF}V${HALF}M${-HALF} ${n}H${HALF}`} stroke="rgba(255,255,255,.16)" />)}
          <circle r={52.8} fill="#fff" />
          <image href="/brand/world-bank-globe.png" x={-44} y={-44} width={88} height={88} transform="rotate(-45)" />
        </Layer>

        {m.jobs.map((job, i) => (
          <g key={job} transform={`translate(${X + SIZE + 8} ${LAYERS[i] + 6})`}>
            <g className={styles.wide}><path d="M0 0H32" stroke="var(--hero-quiet)" /><circle r={2} fill="var(--hero-blue)" /></g>
            <text y={4.5} className={styles.job}>{job}</text>
          </g>
        ))}
        <g textAnchor="end" className={styles.wide}>
          {m.workbench.map((line, i) => <text key={line} x={X - SIZE - 22} y={LAYERS[1] + i * 18} className={styles.strong} fontSize={15}>{line}</text>)}
        </g>

        <HeroProducts x={X - 136} y={634} />
      </svg>
      <p className={styles.note}>{m.scaleTitle}: {m.scaleNote}</p>
    </div>
  );
}
