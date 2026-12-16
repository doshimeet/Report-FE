import { Pie, PieChart } from "recharts"
import { useChartAnimation } from "./static-charts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export interface PieChartDatum {
  label: string
  value: number
}

// FOUNDATIONS defines seven categorical colours (--chart-1 to --chart-7).
const SLICE_COLOR_COUNT = 7

export function PieChartView({
  data,
  ariaLabel,
  interactive = true,
}: {
  data: PieChartDatum[]
  ariaLabel: string
  interactive?: boolean
}) {
  const animate = useChartAnimation()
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
      <PieChart accessibilityLayer={interactive}>
        {interactive && <ChartTooltip
          content={<ChartTooltipContent hideLabel nameKey="slice" />}
        />}
        <Pie isAnimationActive={animate} data={slices} dataKey="value" nameKey="slice" innerRadius="45%" />
        <ChartLegend content={<ChartLegendContent nameKey="slice" />} />
      </PieChart>
    </ChartContainer>
  )
}
