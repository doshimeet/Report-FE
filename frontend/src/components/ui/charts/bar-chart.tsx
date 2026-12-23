import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { HangingLegend, useLegendRoom } from "./chart-legend"
import { useChartAnimation } from "./static-charts"
import { AXIS_WIDTH, axisTick } from "./axis-ticks"

import {
  ChartContainer,
  ChartLegend,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { seriesRows } from "./line-chart"

export interface BarChartDatum {
  label: string
  value: number
}

export function BarChartView({
  data,
  valueLabel,
  ariaLabel,
  series,
}: {
  data: BarChartDatum[]
  valueLabel: string
  ariaLabel: string
  /** Several series (one per economy), drawn side by side instead of `data`, with a legend. */
  series?: { name: string; data: BarChartDatum[] }[]
}) {
  const animate = useChartAnimation()
  const legend = useLegendRoom()
  const many = series && series.length > 1 ? seriesRows(series) : null
  const config: ChartConfig = many?.config ?? {
    value: { label: valueLabel, color: "var(--chart-1)" },
  }

  return (
    <ChartContainer
      config={config}
      role="group"
      aria-label={ariaLabel}
      className="aspect-auto h-full w-full"
    >
      <BarChart data={many?.rows ?? data} margin={many ? legend.margin : undefined} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={AXIS_WIDTH} tickFormatter={axisTick} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        {many ? <ChartLegend content={<HangingLegend boxRef={legend.boxRef} />} /> : null}
        {(many?.keys ?? ["value"]).map((key) => (
          <Bar key={key} isAnimationActive={animate} dataKey={key} fill={`var(--color-${key})`} radius={4} />
        ))}
      </BarChart>
    </ChartContainer>
  )
}
