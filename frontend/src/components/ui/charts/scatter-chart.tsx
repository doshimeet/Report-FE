import {
  CartesianGrid,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts"
import { useChartAnimation } from "./static-charts"
import { AXIS_WIDTH, axisTick } from "./axis-ticks"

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
  const config = {
    points: { label: ariaLabel, color: "var(--chart-1)" },
  } satisfies ChartConfig

  return (
    <ChartContainer
      config={config}
      role="group"
      aria-label={ariaLabel}
      className="aspect-auto h-full w-full"
    >
      <ScatterChart accessibilityLayer margin={{ left: 4, right: 12 }}>
        <CartesianGrid />
        <XAxis
          type="number"
          dataKey="x"
          name={xLabel}
          tickLine={false}
          axisLine={false}
          tickFormatter={axisTick}
        />
        <YAxis
          type="number"
          dataKey="y"
          name={yLabel}
          tickLine={false}
          axisLine={false}
          width={AXIS_WIDTH}
          tickFormatter={axisTick}
        />
        <ZAxis range={[70, 70]} />
        <ChartTooltip
          cursor={{ strokeDasharray: "3 3" }}
          content={<ChartTooltipContent hideLabel />}
        />
        <Scatter isAnimationActive={animate} data={data} fill="var(--color-points)" />
      </ScatterChart>
    </ChartContainer>
  )
}
