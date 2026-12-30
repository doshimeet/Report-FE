import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"
import { HangingLegend, useLegendRoom } from "./chart-legend"
import { useChartAnimation } from "./static-charts"
import { axisTick } from "./axis-ticks"
import { VALUE_LABEL, VALUE_ROOM, acrossProps, seriesColor, upProps, useChartLook } from "./chart-look"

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
  const look = useChartLook()
  const many = series && series.length > 1 ? seriesRows(series, look) : null
  const named = many !== null && look.legend !== false
  const legend = useLegendRoom(named, look.values ? VALUE_ROOM : undefined)
  const config: ChartConfig = many?.config ?? {
    value: { label: valueLabel, color: seriesColor(look, 0) },
  }

  return (
    <ChartContainer
      config={config}
      role="group"
      aria-label={ariaLabel}
      className="aspect-auto h-full w-full"
    >
      <BarChart data={many?.rows ?? data} margin={legend.margin} accessibilityLayer>
        {look.grid === false ? null : <CartesianGrid vertical={false} />}
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} {...acrossProps(look)} />
        <YAxis tickLine={false} axisLine={false} tickFormatter={axisTick} {...upProps(look)} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        {named ? <ChartLegend content={<HangingLegend boxRef={legend.boxRef} />} /> : null}
        {(many?.keys ?? ["value"]).map((key) => (
          <Bar key={key} isAnimationActive={animate} dataKey={key} fill={`var(--color-${key})`} radius={4}>
            {look.values ? <LabelList dataKey={key} {...VALUE_LABEL} /> : null}
          </Bar>
        ))}
      </BarChart>
    </ChartContainer>
  )
}
