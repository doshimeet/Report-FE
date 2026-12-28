import {
  ACCESS_2024,
  ACCESS_AND_LIFE,
  WORLD,
  WORLD_FROM,
} from "@/development-dataworkbench/domain/electricity-access";
import type { WidgetKind, WidgetSize } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";

const m = messages.thumbnail;

// The page is drawn 320 by 280 and scales as a whole, so its text and charts keep their proportions.
const PAGE = { w: 320, h: 280, pad: 12, gap: 8 };
const COLUMNS: Record<WidgetSize, number> = { third: 2, half: 3, full: 6 };
const INSET = 9;

export interface ThumbnailSlot {
  type: WidgetKind;
  size: WidgetSize;
}

/** The kinds the layouts show, in turn: a layout has places, but no widgets of its own. */
export const THUMBNAIL_CYCLE: readonly WidgetKind[] = ["bar", "text", "pie", "line", "stat", "datatable", "area", "scatter"];

const INK = "var(--ink-heading)";
const QUIET = "var(--ink-muted)";
const GRID = "var(--line)";

interface Box {
  w: number;
  h: number;
  /** The slot's place among those of its kind on the page, so two of a kind differ. */
  nth: number;
}

function Title({ children }: { children: string }) {
  return <text y={9} fontSize={10.5} fontWeight={700} fill={INK}>{children}</text>;
}

/** Breaks a sentence into lines for a width, by the average width of a letter. */
function wrap(text: string, width: number, size: number): string[] {
  const most = Math.max(8, Math.floor(width / (size * 0.53)));
  return text.split(" ").reduce<string[]>((lines, word) => {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length < most) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []);
}

function TextBlock({ w, h, nth }: Box) {
  const title = m.titles[nth % m.titles.length];
  // Larger on a full-width place, and smaller in a third, so the words fill it.
  const big = w > 200 ? 20 : w > 100 ? 14 : 11.5;
  const size = w > 200 ? 12.5 : w > 100 ? 9.5 : 8.5;
  const step = size * 1.38;
  const heading = wrap(title, w, big);
  const top = heading.length * big * 1.12 + size + 1;
  const room = Math.max(0, Math.floor((h - top) / step) + 1);
  return (
    <>
      {heading.map((line, i) => <text key={line} y={big * 0.85 + i * big * 1.12} fontSize={big} fontWeight={700} fill={INK}>{line}</text>)}
      {wrap(m.texts[nth % m.texts.length], w, size).slice(0, room).map((line, i) => (
        <text key={i} y={top + i * step} fontSize={size} fill={QUIET}>{line}</text>
      ))}
    </>
  );
}

function Bars({ w, h }: Box) {
  const top = 30;
  const foot = h - 12;
  const step = w / ACCESS_2024.length;
  const wide = Math.min(34, step * 0.64);
  return (
    <>
      <Title>{w > 120 ? m.access : m.accessAxis}</Title>
      {ACCESS_2024.map(({ name, short, code, value }, i) => {
        const tall = ((foot - top) * value) / 100;
        const x = i * step + step / 2;
        return (
          <g key={name} textAnchor="middle">
            <rect x={x - wide / 2} y={foot - tall} width={wide} height={tall} rx={2} fill="var(--chart-1)" />
            {step > 20 ? <text x={x} y={foot - tall - 3} fontSize={8} fontWeight={600} fill={INK}>{value}</text> : null}
            <text x={x} y={h} fontSize={step > 20 ? 8 : 6.5} fill={QUIET}>{step > 60 ? short : code}</text>
          </g>
        );
      })}
      <path d={`M0 ${foot + 0.5}H${w}`} stroke={GRID} />
    </>
  );
}

function Trend({ w, h, filled }: Box & { filled: boolean }) {
  const left = 18;
  const top = 22;
  const foot = h - 12;
  const at = WORLD.map((v, i) => [left + (i / (WORLD.length - 1)) * (w - left - 4), foot - (v / 100) * (foot - top)] as const);
  const line = at.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L");
  const [endX, endY] = at[at.length - 1];
  return (
    <>
      <Title>{w > 140 ? m.world : ACCESS_2024[0].name}</Title>
      {[0, 50, 100].map((v) => {
        const y = foot - (v / 100) * (foot - top);
        return (
          <g key={v}>
            <path d={`M${left} ${y}H${w}`} stroke={GRID} />
            <text x={left - 4} y={y + 3} fontSize={8} fill={QUIET} textAnchor="end">{v}</text>
          </g>
        );
      })}
      {filled ? <path d={`M${left} ${foot}L${line}L${endX} ${foot}Z`} fill="var(--chart-1)" opacity={0.22} /> : null}
      <path d={`M${line}`} fill="none" stroke="var(--chart-1)" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={endX} cy={endY} r={3.4} fill="var(--chart-1)" />
      <text x={left} y={h} fontSize={8} fill={QUIET}>{WORLD_FROM}</text>
      <text x={w} y={h} fontSize={8} fill={QUIET} textAnchor="end">{WORLD_FROM + WORLD.length - 1}</text>
    </>
  );
}

function Donut({ w, h }: Box) {
  const { name, short, value } = ACCESS_2024[2];
  const side = Math.min(w, h - 18);
  const r = side / 2 - 8;
  const beside = w - side > 62;
  const cx = beside ? side / 2 : w / 2;
  const cy = 16 + (h - 16) / 2;
  const round = 2 * Math.PI * r;
  const legend = [
    { label: m.with, value, fill: "var(--chart-1)" },
    { label: m.without, value: Math.round((100 - value) * 10) / 10, fill: "var(--chart-2)" },
  ];
  return (
    <>
      <Title>{w > 150 ? name : short}</Title>
      <g fill="none" strokeWidth={Math.min(15, r * 0.6)} transform={`rotate(-90 ${cx} ${cy})`}>
        <circle cx={cx} cy={cy} r={r} stroke="var(--chart-2)" />
        <circle cx={cx} cy={cy} r={r} stroke="var(--card)" strokeDasharray={`${(value / 100) * round + 3} ${round}`} strokeDashoffset={1.5} />
        <circle cx={cx} cy={cy} r={r} stroke="var(--chart-1)" strokeDasharray={`${(value / 100) * round} ${round}`} />
      </g>
      {beside
        ? legend.map((part, i) => (
            <g key={part.label} transform={`translate(${side + 8} ${cy - 10 + i * 24})`}>
              <rect y={-7} width={7} height={7} rx={1.5} fill={part.fill} />
              <text x={11} fontSize={10} fontWeight={700} fill={INK}>{part.value}%</text>
              <text x={11} y={9} fontSize={8} fill={QUIET}>{part.label}</text>
            </g>
          ))
        : null}
    </>
  );
}

function Scatter({ w, h }: Box) {
  const left = 18;
  const top = 20;
  const foot = h - 12;
  const px = (access: number) => left + ((access - 30) / 65) * (w - left);
  const py = (years: number) => foot - ((years - 52) / 18) * (foot - top);
  return (
    <>
      <Title>{w > 120 ? m.life : m.lifeShort}</Title>
      {[55, 65].map((v) => (
        <g key={v}>
          <path d={`M${left} ${py(v)}H${w}`} stroke={GRID} />
          <text x={left - 4} y={py(v) + 3} fontSize={8} fill={QUIET} textAnchor="end">{v}</text>
        </g>
      ))}
      <path d={`M${left} ${top}V${foot}H${w}`} fill="none" stroke={GRID} />
      {ACCESS_AND_LIFE.map(([access, years]) => <circle key={`${access}`} cx={px(access)} cy={py(years)} r={3.2} fill="var(--chart-2)" stroke="var(--card)" strokeWidth={0.8} />)}
      <text x={w} y={h} fontSize={8} fill={QUIET} textAnchor="end">{m.accessAxis}</text>
    </>
  );
}

function Figure({ w, h, nth }: Box) {
  const { name, short, value } = ACCESS_2024[nth % ACCESS_2024.length];
  const size = Math.min(30, w / 2.9);
  return (
    <>
      <Title>{w > 150 ? name : short}</Title>
      <text y={h / 2 + size / 2 + 2} fontSize={size} fontWeight={700} letterSpacing="-0.04em" fill="var(--chart-1)">{value}%</text>
      <text y={h} fontSize={8} fill={QUIET}>{m.have}</text>
    </>
  );
}

function Table({ w, h }: Box) {
  const rows = Math.min(ACCESS_2024.length, Math.floor((h - 12) / 13));
  const step = (h - 14) / rows;
  return (
    <>
      <rect x={-3} y={-3} width={w + 6} height={15} rx={3} fill="var(--tint)" />
      <text y={8} fontSize={9} fontWeight={700} fill={INK}>{m.country}</text>
      <text x={w} y={8} fontSize={9} fontWeight={700} fill={INK} textAnchor="end">{w > 160 ? m.access : "%"}</text>
      {ACCESS_2024.slice(0, rows).map(({ name, short, value }, i) => (
        <g key={name} transform={`translate(0 ${14 + i * step})`}>
          {i ? <path d={`M0 0H${w}`} stroke={GRID} /> : null}
          <text y={step / 2 + 3.5} fontSize={9.5} fill={QUIET}>{w > 150 ? name : short}</text>
          <text x={w} y={step / 2 + 3.5} fontSize={9.5} fontWeight={600} fill={INK} textAnchor="end">{value}</text>
        </g>
      ))}
    </>
  );
}

function Drawing({ type: kind, ...box }: Box & { type: WidgetKind }) {
  switch (kind) {
    case "bar":
      return <Bars {...box} />;
    case "line":
    case "area":
      return <Trend {...box} filled={kind === "area"} />;
    case "pie":
      return <Donut {...box} />;
    case "scatter":
      return <Scatter {...box} />;
    case "stat":
    case "stats":
      return <Figure {...box} />;
    case "datatable":
      return <Table {...box} />;
    default:
      return <TextBlock {...box} />;
  }
}

/** One widget drawn by itself, for the landing page. Decorative, like the pages below. */
export function WidgetDrawing({ type: kind, w, h, nth = 0, className }: { type: WidgetKind; w: number; h: number; nth?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox={`-3 -3 ${w + 6} ${h + 6}`} preserveAspectRatio="xMinYMid meet" className={className}>
      <Drawing type={kind} w={w} h={h} nth={nth} />
    </svg>
  );
}

// A small picture of a page for the templates and the layouts (owner request 2026-12-15: real widgets
// and figures, not blurred shapes). Every chart and number is drawn from World Bank figures
// (domain/electricity-access.ts). Decorative: the visible name beside it carries the meaning (R-20).
export function PageThumbnail({ rows }: { rows: readonly (readonly ThumbnailSlot[])[] }) {
  const { w, h, pad, gap } = PAGE;
  const tall = (h - 2 * pad - (rows.length - 1) * gap) / rows.length;
  const column = (w - 2 * pad - 5 * gap) / 6;
  const seen = new Map<WidgetKind, number>();
  const slots = rows.flatMap((row, r) => {
    let start = 0;
    return row.map(({ type: kind, size }) => {
      const x = pad + start * (column + gap);
      const span = COLUMNS[size];
      start += span;
      const nth = seen.get(kind) ?? 0;
      seen.set(kind, nth + 1);
      return { type: kind, nth, x, y: pad + r * (tall + gap), w: span * column + (span - 1) * gap };
    });
  });
  return (
    <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="!pointer-events-none block !h-auto !w-full rounded-lg bg-surface-2">
      {slots.map((slot) => (
        <g key={`${slot.x},${slot.y}`} transform={`translate(${slot.x} ${slot.y})`}>
          <rect width={slot.w} height={tall} rx={7} fill="var(--card)" stroke={GRID} strokeWidth={0.75} />
          <g transform={`translate(${INSET} ${INSET})`}>
            <Drawing type={slot.type} nth={slot.nth} w={slot.w - 2 * INSET} h={tall - 2 * INSET} />
          </g>
        </g>
      ))}
    </svg>
  );
}
