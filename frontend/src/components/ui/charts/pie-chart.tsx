import { Pie, PieChart } from "recharts"
import { HangingLegend, useLegendRoom } from "./chart-legend"
import { useChartAnimation } from "./static-charts"
import { axisTick } from "./axis-ticks"
import { VALUE_ROOM, seriesColor, useChartLook } from "./chart-look"

import {
  ChartContainer,
  ChartLegend,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export interface PieChartDatum {
  label: string
  value: number
}

export function PieChartView({
  data,
  ariaLabel,
}: {
  data: PieChartDatum[]
  ariaLabel: string
}) {
  const animate = useChartAnimation()
  const look = useChartLook()
  const named = look.legend !== false
  const legend = useLegendRoom(named, look.values ? VALUE_ROOM : undefined)
  // Slices get stable keys so labels with spaces never become CSS variable names.
  const slices = data.map((datum, index) => ({
    ...datum,
    slice: `slice-${index}`,
    fill: `var(--color-slice-${index})`,
  }))
  const config: ChartConfig = Object.fromEntries(
    data.map((datum, index) => [
      `slice-${index}`,
      {
        label: datum.label,
        color: seriesColor(look, index),
      },
    ])
  )

  return (
    <ChartContainer
      config={config}
      role="group"
      aria-label={ariaLabel}
      className="aspect-auto h-full w-full"
    >
      <PieChart margin={legend.margin} accessibilityLayer>
        <ChartTooltip
          content={<ChartTooltipContent hideLabel nameKey="slice" />}
        />
        <Pie isAnimationActive={animate} data={slices} dataKey="value" nameKey="slice" innerRadius="45%" stroke="var(--card)" strokeWidth={2} label={look.values ? ({ value }: { value?: unknown }) => axisTick(value) : false} />
        {named ? <ChartLegend content={<HangingLegend boxRef={legend.boxRef} nameKey="slice" />} /> : null}
      </PieChart>
    </ChartContainer>
  )
}
