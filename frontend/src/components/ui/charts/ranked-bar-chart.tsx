import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"
import { useChartAnimation } from "./static-charts"
import { axisTick } from "./axis-ticks"
import { VALUE_LABEL, acrossProps, useChartLook } from "./chart-look"
import type { BarChartDatum } from "./bar-chart"

import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"

const NAME_WIDTH = 124
const shortName = (name: unknown) => {
  const text = String(name)
  return text.length > 20 ? `${text.slice(0, 19).trimEnd()}…` : text
}

// Lying bars, one under the other with the name beside each, so many names can be read and no legend is
// needed. A gap marked with dots parts the highest from the lowest.
export function RankedBarChartView({
  highest,
  lowest,
  valueLabel,
  ariaLabel,
}: {
  highest: BarChartDatum[]
  lowest: BarChartDatum[]
  valueLabel: string
  ariaLabel: string
}) {
  const animate = useChartAnimation()
  const look = useChartLook()
  const rows = lowest.length > 0 ? [...highest, { label: "⋯", value: null }, ...lowest] : highest
  return (
    <ChartContainer
      config={{ value: { label: valueLabel, color: "var(--chart-1)" } }}
      role="group"
      aria-label={ariaLabel}
      className="aspect-auto h-full w-full"
    >
      <BarChart data={rows} layout="vertical" barCategoryGap="20%" margin={{ top: 0, bottom: 0, left: 0, right: look.values ? 48 : 12 }} accessibilityLayer>
        {look.grid === false ? null : <CartesianGrid horizontal={false} />}
        <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={axisTick} {...acrossProps({ xTitle: look.yTitle, xLabels: look.yLabels }, 20, "y")} />
        <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={NAME_WIDTH} interval={0} tickFormatter={shortName} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Bar isAnimationActive={animate} dataKey="value" fill="var(--color-value)" radius={3}>
          {look.values ? <LabelList dataKey="value" {...VALUE_LABEL} position="right" /> : null}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
