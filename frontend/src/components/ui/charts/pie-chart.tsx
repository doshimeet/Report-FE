import { Pie, PieChart } from "recharts"
import { HangingLegend, useLegendRoom } from "./chart-legend"
import { useChartAnimation } from "./static-charts"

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

// Seven categorical colours (--chart-1 to --chart-7).
const SLICE_COLOR_COUNT = 7

export function PieChartView({
  data,
  ariaLabel,
}: {
  data: PieChartDatum[]
  ariaLabel: string
}) {
  const animate = useChartAnimation()
  const legend = useLegendRoom()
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
        color: `var(--chart-${(index % SLICE_COLOR_COUNT) + 1})`,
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
        <Pie isAnimationActive={animate} data={slices} dataKey="value" nameKey="slice" innerRadius="45%" stroke="var(--card)" strokeWidth={2} />
        <ChartLegend content={<HangingLegend boxRef={legend.boxRef} nameKey="slice" />} />
      </PieChart>
    </ChartContainer>
  )
}
