import type { IndicatorValues } from "@/development-dataworkbench/domain/data-shape";

const [WIDTH, HEIGHT, PAD] = [72, 22, 2];
/** More lines than this are only a tangle at this size. */
const MOST = 5;

// Presentational (R-27). The values that arrived, as small lines on one scale: a glance at the shape of the
// data, not a chart to read. Drawn from the values only (R-09); the words beside it say what they are (R-20).
export function Sparkline({ values }: { values: IndicatorValues }) {
  const lines = values.series.slice(0, MOST).map((one) => one.points.map((point) => point.value));
  const all = lines.flat();
  const [low, high] = [Math.min(...all), Math.max(...all)];
  const y = (value: number) => (high === low ? HEIGHT / 2 : HEIGHT - PAD - ((value - low) / (high - low)) * (HEIGHT - 2 * PAD));
  return (
    <svg aria-hidden viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-[22px] w-[72px] shrink-0">
      {lines.map((line, at) =>
        line.length > 1 ? (
          <polyline
            key={at}
            points={line.map((value, x) => `${PAD + (x / (line.length - 1)) * (WIDTH - 2 * PAD)},${y(value)}`).join(" ")}
            fill="none"
            strokeWidth={1.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            className={at === 0 ? "stroke-chosen" : "stroke-chosen/35"}
          />
        ) : (
          <circle key={at} cx={WIDTH / 2} cy={y(line[0])} r={2} className="fill-chosen" />
        )
      )}
    </svg>
  );
}
