import Image from "next/image";

import { messages } from "@/atlas/platform/messages";

// Marks used by the storyboard scenes. Everything except the logo image is decorative SVG drawn for
// this project (no third-party icon): the dataset mark, the Knowledge Engine mark and the PDF
// document. Fills and strokes use the existing colour tokens. Coordinates are rounded integers or
// one-decimal values so server and browser render the same markup (no float drift).

const svgProps = { "aria-hidden": true, focusable: false, className: "block size-full" } as const;

/**
 * The World Bank Group logo (transparent PNG), placed directly on the stage with no card behind it. This is the one non-decorative part of the stage: the alt text names it. The logo is a
 * third-party trademark supplied by the owner (permission to be confirmed by the owner).
 * `unoptimized`: a static file, so the Image Optimization API (see CONTEXT 2026-11-18) is not used.
 */
export function WorldBankLogo() {
  return (
    <>
      <Image
        src="/brand/world-bank-group-logo.png"
        alt={messages.landing.hero.logoAlt}
        width={500}
        height={500}
        unoptimized
        priority
        draggable={false}
        className="block size-full object-contain"
      />
    </>
  );
}

/**
 * Public-dataset mark: a database cylinder linked to two small screens. Flat, original artwork.
 * viewBox 120 by 120.
 */
export function DatasetMark() {
  return (
    <svg {...svgProps} viewBox="0 0 120 120">
      {/* links, drawn first so the shapes cover their ends */}
      <path
        d="M48,74 V80 H28 V88 M72,74 V80 H92 V88"
        fill="none"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-accent-foreground"
      />
      {/* cylinder */}
      <path
        d="M36,28 V66 A24,8 0 0 0 84,66 V28 Z"
        className="fill-accent-foreground"
      />
      <path
        d="M36,42 A24,8 0 0 0 84,42 M36,54 A24,8 0 0 0 84,54"
        fill="none"
        strokeWidth={2}
        className="stroke-card"
      />
      <ellipse cx={60} cy={28} rx={24} ry={8} className="fill-chart-2" />
      {/* two small screens */}
      <rect x={10} y={88} width={36} height={22} rx={4} className="fill-card stroke-primary" strokeWidth={2.5} />
      <rect x={74} y={88} width={36} height={22} rx={4} className="fill-card stroke-primary" strokeWidth={2.5} />
      <rect x={17} y={101} width={5} height={5} rx={1} className="fill-chart-1" />
      <rect x={25} y={96} width={5} height={10} rx={1} className="fill-chart-2" />
      <rect x={33} y={99} width={5} height={7} rx={1} className="fill-chart-3" />
      <path d="M82,104 L90,97 L96,101 L104,93" fill="none" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="stroke-chart-5" />
    </svg>
  );
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const NODE_TURNS = [0, 1, 2, 3, 4, 5].map((i) => i / 6);
const NODE_FILLS = ["fill-chart-1", "fill-chart-2", "fill-chart-3", "fill-chart-4", "fill-chart-6", "fill-chart-5"];

/** Knowledge Engine mark: a hub with six spokes and nodes in the series colours. viewBox 120. */
export function EngineMark() {
  const points = NODE_TURNS.map((turn) => {
    const angle = turn * Math.PI * 2 - Math.PI / 2;
    return {
      x: round1(60 + 42 * Math.cos(angle)),
      y: round1(60 + 42 * Math.sin(angle)),
      x1: round1(60 + 18 * Math.cos(angle)),
      y1: round1(60 + 18 * Math.sin(angle)),
    };
  });
  return (
    <svg {...svgProps} viewBox="0 0 120 120">
      <circle cx={60} cy={60} r={32} fill="none" strokeWidth={1.5} strokeDasharray="3 5" className="stroke-primary/50" />
      {points.map((p, index) => (
        <g key={index}>
          <line x1={p.x1} y1={p.y1} x2={p.x} y2={p.y} strokeWidth={2.5} strokeLinecap="round" className="stroke-primary/60" />
          <circle cx={p.x} cy={p.y} r={7} className={`${NODE_FILLS[index]} stroke-card`} strokeWidth={2} />
        </g>
      ))}
      <circle cx={60} cy={60} r={20} className="fill-accent-foreground" />
      <circle cx={60} cy={60} r={11} className="fill-primary" />
      <circle cx={60} cy={60} r={4.5} className="fill-card" />
    </svg>
  );
}

/** PDF document: a page with a folded corner, a chart hint and a red band. viewBox 80 by 100. */
export function PdfIcon() {
  return (
    <svg {...svgProps} viewBox="0 0 80 100">
      <path
        d="M12,4 H50 L74,28 V90 A6,6 0 0 1 68,96 H12 A6,6 0 0 1 6,90 V10 A6,6 0 0 1 12,4 Z"
        strokeWidth={3}
        strokeLinejoin="round"
        className="fill-card stroke-accent-foreground"
      />
      <path d="M50,4 V28 H74" fill="none" strokeWidth={3} strokeLinejoin="round" className="stroke-accent-foreground" />
      <rect x={16} y={36} width={8} height={14} rx={1.5} className="fill-chart-2" />
      <rect x={28} y={30} width={8} height={20} rx={1.5} className="fill-chart-1" />
      <rect x={40} y={40} width={8} height={10} rx={1.5} className="fill-chart-3" />
      <rect x={14} y={60} width={52} height={22} rx={4} className="fill-chart-5" />
      <rect x={21} y={68} width={10} height={6} rx={1.5} className="fill-card" />
      <rect x={35} y={68} width={10} height={6} rx={1.5} className="fill-card" />
      <rect x={49} y={68} width={10} height={6} rx={1.5} className="fill-card" />
    </svg>
  );
}
