import type { ReactNode } from "react";

import { ACCESS_2024, BANGLADESH } from "@/development-dataworkbench/domain/electricity-access";
import { messages } from "@/development-dataworkbench/platform/messages";

import styles from "./hero-flow.module.css";

const m = messages.landing.flow;
const latest = `${ACCESS_2024[0].value}%`;

const LINE = "var(--hero-line)";
const TINT = "var(--hero-tint)";
const BLUE = "var(--hero-blue)";

function Sheet({ x, y, w, h, r = 4 }: { x: number; y: number; w: number; h: number; r?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={r} fill="var(--hero-card)" stroke={LINE} />;
}

// Grey bars that stand for lines of text.
function Lines({ x, y, widths }: { x: number; y: number; widths: readonly number[] }) {
  return widths.map((w, i) => <rect key={i} x={x} y={y + i * 7} width={w} height={3} rx={1.5} fill={LINE} />);
}

function Trend({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const points = BANGLADESH.map((v, i) => `${(x + (i / (BANGLADESH.length - 1)) * w).toFixed(1)},${(y + h - (v / 100) * h).toFixed(1)}`).join(" ");
  return (
    <>
      <polygon points={`${x},${y + h} ${points} ${x + w},${y + h}`} fill={TINT} />
      <polyline points={points} fill="none" stroke={BLUE} strokeWidth={1.8} strokeLinejoin="round" />
    </>
  );
}

// The app's mark for a number checked against its source.
export function Checked({ x, y, scale = 1, color = BLUE }: { x: number; y: number; scale?: number; color?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${scale})`}
      d="M1 6l3.2 3.6L10.6 1.6M6.6 8.2L8 9.6 14.6 1.6"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function Report() {
  return (
    <>
      <Sheet x={63} y={0} w={112} h={180} />
      {m.sampleTitle.map((line, i) => (
        <text key={line} x={74} y={18 + i * 13} className={styles.strong} fontSize={11}>{line}</text>
      ))}
      <Lines x={74} y={39} widths={[90, 72]} />
      <Trend x={74} y={56} w={90} h={40} />
      <text x={74} y={114} className={styles.figure} fontSize={13}>{latest}</text>
      <Checked x={117} y={105} scale={0.8} />
      <Lines x={74} y={122} widths={[90, 90, 60]} />
    </>
  );
}

function SlideDeck() {
  return (
    <>
      <Sheet x={30} y={2} w={200} h={118} r={5} />
      <Sheet x={19} y={10} w={200} h={118} r={5} />
      <Sheet x={8} y={18} w={200} h={118} r={5} />
      <text x={22} y={50} className={styles.figure} fontSize={25}>{latest}</text>
      <Checked x={98} y={37} scale={1.1} />
      <text x={22} y={66} className={styles.quiet} fontSize={9.5}>{m.sampleClaim}</text>
      <Trend x={8.5} y={76} w={199} h={59.5} />
    </>
  );
}

function Dashboard() {
  return (
    <>
      {ACCESS_2024.slice(0, 3).map(({ country, value }, i) => (
        <g key={country} transform={`translate(${i * 80} 2)`}>
          <Sheet x={0} y={0} w={76} h={42} r={5} />
          <text x={9} y={19} className={styles.figure} fontSize={14}>{value}%</text>
          <text x={9} y={33} className={styles.quiet} fontSize={8.5}>{country}</text>
        </g>
      ))}
      <Sheet x={0} y={50} w={236} h={92} r={5} />
      {ACCESS_2024.map(({ country, value }, i) => (
        <g key={country} transform={`translate(0 ${59 + i * 16})`}>
          <text x={10} y={7} className={styles.quiet} fontSize={8.5}>{country}</text>
          <rect x={66} width={158} height={8} rx={4} fill={LINE} />
          <rect x={66} width={(158 * value) / 100} height={8} rx={4} fill={BLUE} />
        </g>
      ))}
    </>
  );
}

function Widget() {
  return (
    <>
      <Sheet x={43} y={4} w={152} h={134} r={12} />
      <text x={58} y={42} className={styles.figure} fontSize={27}>{latest}</text>
      <Checked x={139} y={27} scale={1.2} />
      <text x={58} y={59} className={styles.quiet} fontSize={8.5}>{m.sampleClaim}</text>
      <Trend x={58} y={72} w={122} h={50} />
    </>
  );
}

const SLOTS = [
  { x: 73, y: 10, w: 92, h: 18 },
  { x: 73, y: 34, w: 92, h: 50 },
  { x: 73, y: 90, w: 43, h: 46 },
  { x: 122, y: 90, w: 43, h: 46 },
] as const;

function Template() {
  return (
    <>
      <Sheet x={63} y={0} w={112} h={180} />
      {SLOTS.map(({ x, y, w, h }, i) => (
        <g key={m.templateSlots[i]}>
          <rect x={x} y={y} width={w} height={h} rx={3} fill={TINT} stroke={BLUE} strokeDasharray="4 3" />
          <text x={x + w / 2} y={y + h / 2 + 3} fontSize={8.5} fill={BLUE} textAnchor="middle">{m.templateSlots[i]}</text>
        </g>
      ))}
    </>
  );
}

const BRANCHES = [
  { x: 16, y: 6, w: 132, fill: BLUE },
  { x: 48, y: 38, w: 112, fill: TINT },
  { x: 48, y: 64, w: 112, fill: TINT },
  { x: 80, y: 90, w: 112, fill: LINE },
  { x: 48, y: 116, w: 112, fill: TINT },
] as const;

function Structure() {
  return (
    <>
      <path d="M30 24V126M30 48H48M30 74H48M30 126H48M62 84V100H80" fill="none" stroke="var(--hero-quiet)" />
      {BRANCHES.map(({ x, y, w, fill }, i) => (
        <g key={m.structure[i]}>
          <rect x={x} y={y} width={w} height={20} rx={5} fill={fill} />
          <text x={x + 9} y={y + 13.5} fontSize={9} fontWeight={500} fill={i === 0 ? "var(--hero-card)" : "var(--hero-ink)"}>{m.structure[i]}</text>
        </g>
      ))}
    </>
  );
}

const PRODUCTS: readonly { name: string; drawing: ReactNode }[] = [
  { name: m.products.report, drawing: <Report /> },
  { name: m.products.slides, drawing: <SlideDeck /> },
  { name: m.products.dashboard, drawing: <Dashboard /> },
  { name: m.products.widget, drawing: <Widget /> },
  { name: m.products.template, drawing: <Template /> },
  { name: m.products.structure, drawing: <Structure /> },
];

// One card that shows each kind of product in turn. With less motion asked for, it stays on the report.
export function HeroProducts({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={272} height={196} rx={14} fill="var(--hero-card)" stroke={LINE} filter="url(#hero-card-shadow)" />
      <clipPath id="hero-product-card"><rect x={0.5} y={0.5} width={271} height={195} rx={13.5} /></clipPath>
      <g clipPath="url(#hero-product-card)">
        {PRODUCTS.map(({ name, drawing }, i) => (
          <g key={name} className={styles.product} style={{ animationDelay: `${((i - PRODUCTS.length) * 2.2).toFixed(1)}s` }}>
            <text x={17} y={25} className={styles.strong} fontSize={13}>{name}</text>
            <g transform="translate(17 36)">{drawing}</g>
          </g>
        ))}
      </g>
    </g>
  );
}
