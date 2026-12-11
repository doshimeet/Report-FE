import { Area, AreaChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import { useChartAnimation } from "./static-charts"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export interface SeriesDatum {
  label: string
  value: number
}

// One series over an ordered category axis (usually years). `filled` draws an area under the line.
// The chart wrapper is the only place that imports Recharts (R-28).
export function LineChartView({
  data,
  valueLabel,
  ariaLabel,
  filled = false,
}: {
  data: SeriesDatum[]
  valueLabel: string
  ariaLabel: string
  filled?: boolean
}) {
  const animate = useChartAnimation()
  const config = {
    value: { label: valueLabel, color: "var(--chart-1)" },
  } satisfies ChartConfig

  const axes = (
    <>
      <CartesianGrid vertical={false} />
      <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
      <YAxis tickLine={false} axisLine={false} width={36} />
      <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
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
        <AreaChart data={data} accessibilityLayer>
          {axes}
          <Area
            isAnimationActive={animate}
            dataKey="value"
            type="monotone"
            stroke="var(--color-value)"
            strokeWidth={2}
            fill="var(--color-value)"
            fillOpacity={0.18}
          />
        </AreaChart>
      ) : (
        <LineChart data={data} accessibilityLayer>
          {axes}
          <Line
            isAnimationActive={animate}
            dataKey="value"
            type="monotone"
            stroke="var(--color-value)"
            strokeWidth={2}
            dot={{ r: 3, fill: "var(--color-value)" }}
          />
        </LineChart>
      )}
    </ChartContainer>
  )
}
