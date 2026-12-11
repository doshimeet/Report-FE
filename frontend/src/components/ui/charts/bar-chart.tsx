import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { useChartAnimation } from "./static-charts"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export interface BarChartDatum {
  label: string
  value: number
}

export function BarChartView({
  data,
  valueLabel,
  ariaLabel,
}: {
  data: BarChartDatum[]
  valueLabel: string
  ariaLabel: string
}) {
  const animate = useChartAnimation()
  const config = {
    value: { label: valueLabel, color: "var(--chart-1)" },
  } satisfies ChartConfig

  return (
    <ChartContainer
      config={config}
      role="group"
      aria-label={ariaLabel}
      className="aspect-auto h-full w-full"
    >
      <BarChart data={data} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={36} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Bar isAnimationActive={animate} dataKey="value" fill="var(--color-value)" radius={4} />
      </BarChart>
    </ChartContainer>
  )
}
