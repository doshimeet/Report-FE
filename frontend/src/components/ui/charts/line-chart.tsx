import { Area, AreaChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import { useChartAnimation } from "./static-charts"
import { AXIS_WIDTH, axisTick } from "./axis-ticks"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export interface SeriesDatum {
  label: string
  value: number
}

/** Several named series as chart rows, one per label in the order they first appear, with a config
 *  entry and a colour per series. */
export function seriesRows(series: { name: string; data: { label: string; value: number }[] }[]) {
  const labels = [...new Set(series.flatMap((one) => one.data.map((d) => d.label)))]
  const rows = labels.map((label) => ({
    label,
    ...Object.fromEntries(series.map((one, index) => [`s${index}`, one.data.find((d) => d.label === label)?.value])),
  }))
  const config = Object.fromEntries(
    series.map((one, index) => [`s${index}`, { label: one.name, color: `var(--chart-${(index % 7) + 1})` }])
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
  const many = series && series.length > 1 ? seriesRows(series) : null
  const config: ChartConfig = many?.config ?? {
    value: { label: valueLabel, color: "var(--chart-1)" },
  }
  const keys = many?.keys ?? ["value"]

  const axes = (
    <>
      <CartesianGrid vertical={false} />
      <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
      <YAxis tickLine={false} axisLine={false} width={AXIS_WIDTH} tickFormatter={axisTick} />
      <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
      {many ? <ChartLegend content={<ChartLegendContent />} /> : null}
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
        <AreaChart data={many?.rows ?? data} accessibilityLayer>
          {axes}
          {keys.map((key) => (
            <Area
              key={key}
              isAnimationActive={animate}
              dataKey={key}
              type="monotone"
              stroke={`var(--color-${key})`}
              strokeWidth={2}
              fill={`var(--color-${key})`}
              fillOpacity={0.18}
            />
          ))}
        </AreaChart>
      ) : (
        <LineChart data={many?.rows ?? data} accessibilityLayer>
          {axes}
          {keys.map((key) => (
            <Line
              key={key}
              isAnimationActive={animate}
              dataKey={key}
              type="monotone"
              stroke={`var(--color-${key})`}
              strokeWidth={2}
              dot={{ r: 3, fill: `var(--color-${key})` }}
            />
          ))}
        </LineChart>
      )}
    </ChartContainer>
  )
}
