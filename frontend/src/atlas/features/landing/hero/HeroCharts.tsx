import {
  AREA_BACK,
  AREA_FRONT,
  BAR_HEIGHTS,
  BLOCKS,
  BUBBLES,
  DONUT_SHARES,
  GAUGE,
  HBAR_LENGTHS,
  HEAT,
  LINE_A,
  LINE_B,
  PIE_SHARES,
  RADAR,
  STACKS,
  STACK_TOTALS,
  TEXT_LINES_FULL,
  TEXT_LINES_HALF,
} from "./hero-fixtures";

// Textless chart silhouettes for the hero. Every shape is aria-hidden decoration (the whole hero
// illustration is): no axes, gridlines, labels or numbers. Fills use the data/1..7 tokens
// (bg/fill-chart-N); skeleton lines use the neutral tokens. Slices and segments are told apart by
// their position and by separating gaps, and nothing here carries meaning (R-20 not applicable).

const SLICE_FILLS = ["fill-chart-6", "fill-chart-1", "fill-chart-5", "fill-chart-3", "fill-chart-4"];
const DONUT_FILLS = ["fill-chart-2", "fill-chart-6", "fill-chart-4", "fill-chart-3"];
const STACK_FILLS = ["fill-chart-1", "fill-chart-2", "fill-chart-6"];

const svgProps = { "aria-hidden": true, focusable: false, className: "block h-full w-full" } as const;

// Point on a circle, angle in turns from 12 o'clock.
const polar = (cx: number, cy: number, r: number, turn: number) => {
  const a = turn * Math.PI * 2 - Math.PI / 2;
  // Rounded: server and browser can differ in the last float digits, which broke hydration.
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return [round(cx + r * Math.cos(a)), round(cy + r * Math.sin(a))] as const;
};

function slicePath(cx: number, cy: number, r: number, inner: number, from: number, to: number) {
  const large = to - from > 0.5 ? 1 : 0;
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  if (inner === 0) return `M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${large} 1 ${x2},${y2} Z`;
  const [x3, y3] = polar(cx, cy, inner, to);
  const [x4, y4] = polar(cx, cy, inner, from);
  return `M${x1},${y1} A${r},${r} 0 ${large} 1 ${x2},${y2} L${x3},${y3} A${inner},${inner} 0 ${large} 0 ${x4},${y4} Z`;
}

function Slices({ shares, inner, fills }: { shares: number[]; inner: number; fills: string[] }) {
  const ends = shares.map((_, index) => shares.slice(0, index + 1).reduce((a, b) => a + b, 0));
  return (
    <svg {...svgProps} viewBox="0 0 60 60" preserveAspectRatio="xMidYMid meet">
      {shares.map((share, index) => {
        const from = ends[index] - share;
        return (
          <path
            key={index}
            d={slicePath(30, 30, 28, inner, from, ends[index])}
            className={`${fills[index % fills.length]} stroke-card`}
            strokeWidth={1.2}
          />
        );
      })}
    </svg>
  );
}

export const PieChart = () => <Slices shares={PIE_SHARES} inner={0} fills={SLICE_FILLS} />;
export const DonutChart = () => <Slices shares={DONUT_SHARES} inner={16} fills={DONUT_FILLS} />;

// Flat bars in one solid colour, flat tops, descending.
export function BarChart() {
  return (
    <svg {...svgProps} viewBox="0 0 100 60" preserveAspectRatio="none">
      {BAR_HEIGHTS.map((height, index) => (
        <rect key={index} x={index * 20 + 2} y={60 - height * 60} width={16} height={height * 60} className="fill-chart-1" />
      ))}
    </svg>
  );
}

export function HorizontalBars() {
  return (
    <svg {...svgProps} viewBox="0 0 100 60" preserveAspectRatio="none">
      {HBAR_LENGTHS.map((length, index) => (
        <rect key={index} x={0} y={index * 12 + 1} width={length * 100} height={9} className="fill-chart-6" />
      ))}
    </svg>
  );
}

export function StackedBars() {
  return (
    <svg {...svgProps} viewBox="0 0 100 60" preserveAspectRatio="none">
      {STACKS.map((segments, index) => {
        let top = 60;
        return segments.map((share, segment) => {
          const height = share * STACK_TOTALS[index] * 60;
          top -= height;
          return (
            <rect
              key={`${index}-${segment}`}
              x={index * 20 + 2}
              y={top}
              width={16}
              height={height}
              className={`${STACK_FILLS[segment]} stroke-card`}
              strokeWidth={0.6}
            />
          );
        });
      })}
    </svg>
  );
}

const linePoints = (values: number[], height: number) =>
  values.map((v, i) => `${(i / (values.length - 1)) * 100},${height - v * (height - 4) - 2}`);

export function LineChart() {
  return (
    <svg {...svgProps} viewBox="0 0 100 40" preserveAspectRatio="none">
      <polyline
        points={linePoints(LINE_B, 40).join(" ")}
        fill="none"
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className="stroke-chart-4"
      />
      <polyline
        points={linePoints(LINE_A, 40).join(" ")}
        fill="none"
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className="stroke-chart-1"
      />
    </svg>
  );
}

export function AreaChart() {
  const area = (values: number[]) => `0,40 ${linePoints(values, 40).join(" ")} 100,40`;
  return (
    <svg {...svgProps} viewBox="0 0 100 40" preserveAspectRatio="none">
      <polygon points={area(AREA_BACK)} className="fill-chart-2" fillOpacity={0.55} />
      <polygon points={area(AREA_FRONT)} className="fill-chart-1" fillOpacity={0.9} />
    </svg>
  );
}

const BUBBLE_FILLS = ["fill-chart-1", "fill-chart-5", "fill-chart-3", "fill-chart-4", "fill-chart-6", "fill-chart-2"];

export function BubbleChart() {
  return (
    <svg {...svgProps} viewBox="0 0 100 60" preserveAspectRatio="xMidYMid meet">
      {BUBBLES.map((bubble, index) => (
        <circle
          key={index}
          cx={bubble.x * 90 + 5}
          cy={bubble.y * 44 + 8}
          r={bubble.r * 0.8}
          className={BUBBLE_FILLS[index % BUBBLE_FILLS.length]}
          fillOpacity={0.85}
        />
      ))}
    </svg>
  );
}

export function RadarChart() {
  const spoke = (turn: number, length: number) => polar(30, 30, 26 * length, turn);
  const ring = (length: number) =>
    RADAR.map((_, i) => spoke(i / RADAR.length, length).join(",")).join(" ");
  const data = RADAR.map((value, i) => spoke(i / RADAR.length, value).join(",")).join(" ");
  return (
    <svg {...svgProps} viewBox="0 0 60 60" preserveAspectRatio="xMidYMid meet">
      <polygon points={ring(1)} className="fill-muted" />
      <polygon points={ring(0.55)} className="fill-card" />
      <polygon
        points={data}
        className="fill-chart-6 stroke-chart-6"
        fillOpacity={0.55}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GaugeChart() {
  const [bx, by] = polar(30, 34, 26, 0.75 + GAUGE / 2);
  return (
    <svg {...svgProps} viewBox="0 0 60 38" preserveAspectRatio="xMidYMid meet">
      <path d="M4,34 A26,26 0 0 1 56,34" fill="none" strokeWidth={8} className="stroke-muted" />
      <path
        d={`M4,34 A26,26 0 0 1 ${bx},${by}`}
        fill="none"
        strokeWidth={8}
        className="stroke-chart-3"
      />
    </svg>
  );
}

export function HeatGrid() {
  return (
    <svg {...svgProps} viewBox="0 0 70 40" preserveAspectRatio="none">
      {HEAT.map((row, y) =>
        row.map((value, x) => (
          <rect
            key={`${x}-${y}`}
            x={x * 10 + 0.8}
            y={y * 10 + 0.8}
            width={8.4}
            height={8.4}
            className="fill-chart-1"
            fillOpacity={0.12 + value * 0.88}
          />
        )),
      )}
    </svg>
  );
}

// An abstract block map (a treemap look). It is not a geographic map (R-36).
const BLOCK_FILLS = ["fill-chart-1", "fill-chart-2", "fill-chart-3", "fill-chart-4", "fill-chart-6", "fill-chart-7"];

export function BlockMap() {
  return (
    <svg {...svgProps} viewBox="0 0 100 60" preserveAspectRatio="none">
      {BLOCKS.map((block, index) => (
        <rect key={index} x={block.x} y={block.y} width={block.w} height={block.h} className={BLOCK_FILLS[index % BLOCK_FILLS.length]} />
      ))}
    </svg>
  );
}

// Skeleton text: grey rounded lines, no characters. The first line is a darker "heading" line.
export function TextLines({ size }: { size: "full" | "half" }) {
  const lines = size === "full" ? TEXT_LINES_FULL : TEXT_LINES_HALF;
  return (
    <div aria-hidden className="flex h-full min-h-0 flex-col justify-center gap-[7px] overflow-hidden">
      {lines.map((width, index) => (
        <i
          key={index}
          style={{ inlineSize: `${width * 100}%` }}
          className={`block h-[5px] flex-none rounded-full ${index === 0 ? "bg-accent-foreground/30" : "bg-border"}`}
        />
      ))}
    </div>
  );
}
