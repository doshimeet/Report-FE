import { LIFE_EXPECTANCY } from "./chat-lines-data";

const W = 1440;
const H = 900;

/** A smooth line through the figures of one country, across the whole picture. */
function pathOf(values: readonly number[]): string {
  const at = values.map((v, i) => [(i / (values.length - 1)) * W, H - 40 - ((v - 30) / 55) * (H - 120)] as const);
  const n = (value: number) => value.toFixed(1);
  return at.reduce((d, [x, y], i) => {
    if (i === 0) return `M${n(x)} ${n(y)}`;
    const [px, py] = at[i - 1];
    const before = at[Math.max(0, i - 2)];
    const after = at[Math.min(at.length - 1, i + 1)];
    return `${d}C${n(px + (x - before[0]) / 6)} ${n(py + (y - before[1]) / 6)} ${n(x - (after[0] - px) / 6)} ${n(y - (after[1] - py) / 6)} ${n(x)} ${n(y)}`;
  }, "");
}

const PATHS = LIFE_EXPECTANCY.map(pathOf);

// Behind the chat (owner request 2026-12-15, "add some creative feature for the background"): one fine
// line per country, rising as its people live longer, with a light that runs along it. While an answer
// is prepared, more lights run, and faster. Decorative, so hidden from screen readers; still for people
// who ask for less motion. Styles: .chat-lines in globals.css.
export function ChatLines({ busy, talking }: { busy: boolean; talking: boolean }) {
  return (
    <svg
      aria-hidden
      data-busy={busy}
      data-talking={talking}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className="chat-lines pointer-events-none absolute inset-0 -z-10 size-full"
      fill="none"
      stroke="var(--brand)"
      strokeLinecap="round"
    >
      {PATHS.map((d, i) => (
        <g key={i}>
          <path d={d} strokeWidth={1.5} opacity={0.3 + (i % 4) * 0.08} />
          <path d={d} pathLength={100} strokeWidth={2.25} className="chat-line-pulse" style={{ animationDelay: `${-i * 5.3}s` }} />
          <path d={d} pathLength={100} strokeWidth={2.75} data-busy className="chat-line-pulse" style={{ animationDelay: `${-i * 0.9}s` }} />
        </g>
      ))}
    </svg>
  );
}
