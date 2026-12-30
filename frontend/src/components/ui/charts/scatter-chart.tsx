import {
  CartesianGrid,
  LabelList,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts"
import { useChartAnimation } from "./static-charts"
import { axisTick } from "./axis-ticks"
import { VALUE_LABEL, VALUE_ROOM, acrossProps, seriesColor, upProps, useChartLook } from "./chart-look"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export interface ScatterChartDatum {
  label: string
  x: number
  y: number
}

export function ScatterChartView({
  data,
  xLabel,
  yLabel,
  ariaLabel,
}: {
  data: ScatterChartDatum[]
  xLabel: string
  yLabel: string
  ariaLabel: string
}) {
  const animate = useChartAnimation()
  const look = useChartLook()
  const config = {
    points: { label: ariaLabel, color: seriesColor(look, 0) },
  } satisfies ChartConfig

  return (
    <ChartContainer
      config={config}
      role="group"
      aria-label={ariaLabel}
      className="aspect-auto h-full w-full"
    >
      <ScatterChart accessibilityLayer margin={{ top: look.values ? VALUE_ROOM : 5, left: 4, right: 12 }}>
        {look.grid === false ? null : <CartesianGrid />}
        <XAxis
          type="number"
          dataKey="x"
          name={xLabel}
          tickLine={false}
          axisLine={false}
          tickFormatter={axisTick}
          {...acrossProps(look)}
        />
        <YAxis
          type="number"
          dataKey="y"
          name={yLabel}
          tickLine={false}
          axisLine={false}
          tickFormatter={axisTick}
          {...upProps(look)}
        />
        <ZAxis range={[70, 70]} />
        <ChartTooltip
          cursor={{ strokeDasharray: "3 3" }}
          content={<ChartTooltipContent hideLabel />}
        />
        <Scatter isAnimationActive={animate} data={data} fill="var(--color-points)">
          {look.values ? <LabelList dataKey="y" {...VALUE_LABEL} /> : null}
        </Scatter>
      </ScatterChart>
    </ChartContainer>
  )
}
