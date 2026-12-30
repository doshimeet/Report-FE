import { Area, AreaChart, CartesianGrid, LabelList, Line, LineChart, XAxis, YAxis } from "recharts"
import { HangingLegend, useLegendRoom } from "./chart-legend"
import { useChartAnimation } from "./static-charts"
import { axisTick } from "./axis-ticks"
import { VALUE_LABEL, VALUE_ROOM, acrossProps, seriesColor, upProps, useChartLook, type ChartLook } from "./chart-look"

import {
  ChartContainer,
  ChartLegend,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

// Each series has its own point shape and line pattern as well as its colour, so no one has to tell
// the lines apart by colour alone (R-20, WCAG 1.4.1). The legend shows the same shapes.
const SHAPES = [
  "M0-4a4 4 0 1 0 0 8a4 4 0 1 0 0-8Z", // circle
  "M-3.5-3.5H3.5V3.5H-3.5Z", // square
  "M0-4.6L4.6 3.6H-4.6Z", // triangle
  "M0-5L5 0L0 5L-5 0Z", // diamond
  "M0 4.6L-4.6-3.6H4.6Z", // triangle, point down
  "M-1.5-4.5H1.5V-1.5H4.5V1.5H1.5V4.5H-1.5V1.5H-4.5V-1.5H-1.5Z", // plus
  "M-5-2.5H5V2.5H-5Z", // bar
]
const DASHES = [undefined, "8 4", "3 3", "10 3 3 3", "14 4", "6 3 2 3 2 3", "2 5"]

// One of each shape in each colour, made once: a colour can be chosen for a series, and its shape stays its own.
const markers = SHAPES.map((shape) =>
  SHAPES.map((_, color) => {
    function Marker() {
      return (
        <svg aria-hidden viewBox="-6 -6 12 12">
          <path d={shape} fill={`var(--chart-${color + 1})`} />
        </svg>
      )
    }
    return Marker
  })
)

const points = SHAPES.map((shape) =>
  SHAPES.map((_, color) => {
    function Point({ cx, cy, value }: { cx?: number; cy?: number; value?: unknown }) {
      if (cx === undefined || cy === undefined || value === undefined || value === null) return <g />
      return <path d={shape} transform={`translate(${cx} ${cy})`} fill={`var(--chart-${color + 1})`} />
    }
    return Point
  })
)
const colorAt = (look: ChartLook, index: number) => (look.colors?.[index] ?? (index % 7) + 1) - 1

export interface SeriesDatum {
  label: string
  value: number
}

/** Several named series as chart rows, one per label in the order they first appear, with a config
 *  entry and a colour per series. */
export function seriesRows(series: { name: string; data: { label: string; value: number }[] }[], look: ChartLook = {}) {
  const labels = [...new Set(series.flatMap((one) => one.data.map((d) => d.label)))]
  const rows = labels.map((label) => ({
    label,
    ...Object.fromEntries(series.map((one, index) => [`s${index}`, one.data.find((d) => d.label === label)?.value])),
  }))
  const config = Object.fromEntries(
    series.map((one, index) => [`s${index}`, { label: one.name, color: seriesColor(look, index) }])
  ) satisfies ChartConfig
  return { rows, config, keys: series.map((_, index) => `s${index}`) }
}

// One series over an ordered category axis (usually years). `filled` draws an area under the line.
// The chart wrapper is the only place that imports Recharts (R-28).
export function LineChartView({
  data,
  valueLabel,
  ariaLabel,
  filled = false,
  series,
}: {
  data: SeriesDatum[]
  valueLabel: string
  ariaLabel: string
  filled?: boolean
  /** Several series (one per economy), drawn instead of `data`, with a legend. */
  series?: { name: string; data: SeriesDatum[] }[]
}) {
  const animate = useChartAnimation()
  const look = useChartLook()
  const many = series && series.length > 1 ? seriesRows(series, look) : null
  const named = many !== null && look.legend !== false
  const legend = useLegendRoom(named, look.values ? VALUE_ROOM : undefined)
  const config: ChartConfig = many?.config ?? {
    value: { label: valueLabel, color: seriesColor(look, 0) },
  }
  const keys = many?.keys ?? ["value"]
  if (many) keys.forEach((key, index) => Object.assign(config[key], { icon: markers[index % 7][colorAt(look, index)] }))

  const axes = (
    <>
      {look.grid === false ? null : <CartesianGrid vertical={false} />}
      <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} {...acrossProps(look)} />
      <YAxis tickLine={false} axisLine={false} tickFormatter={axisTick} {...upProps(look)} />
      <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
      {named ? <ChartLegend content={<HangingLegend boxRef={legend.boxRef} />} /> : null}
    </>
  )

  return (
    <ChartContainer
      config={config}
      role="group"
      aria-label={ariaLabel}
      className="aspect-auto h-full w-full"
    >
      {filled ? (
        <AreaChart data={many?.rows ?? data} margin={legend.margin} accessibilityLayer>
          {axes}
          {keys.map((key, index) => (
            <Area
              key={key}
              isAnimationActive={animate}
              dataKey={key}
              type="monotone"
              stroke={`var(--color-${key})`}
              strokeWidth={2}
              strokeDasharray={DASHES[index % 7]}
              fill={`var(--color-${key})`}
              fillOpacity={0.18}
            >
              {look.values ? <LabelList dataKey={key} {...VALUE_LABEL} /> : null}
            </Area>
          ))}
        </AreaChart>
      ) : (
        <LineChart data={many?.rows ?? data} margin={legend.margin} accessibilityLayer>
          {axes}
          {keys.map((key, index) => (
            <Line
              key={key}
              isAnimationActive={animate}
              dataKey={key}
              type="monotone"
              stroke={`var(--color-${key})`}
              strokeWidth={2}
              strokeDasharray={DASHES[index % 7]}
              dot={points[index % 7][colorAt(look, index)]}
            >
              {look.values ? <LabelList dataKey={key} {...VALUE_LABEL} /> : null}
            </Line>
          ))}
        </LineChart>
      )}
    </ChartContainer>
  )
}
