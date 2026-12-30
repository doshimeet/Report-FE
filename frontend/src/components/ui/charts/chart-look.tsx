import { createContext, useContext } from "react"

import { AXIS_WIDTH, axisTick } from "./axis-ticks"

/** How the author wants a chart drawn. What is left out is as usual. */
export interface ChartLook {
  xTitle?: string
  yTitle?: string
  xLabels?: boolean
  yLabels?: boolean
  grid?: boolean
  legend?: boolean
  /** The values are written on the chart. */
  values?: boolean
  /** The colour of each series in its order, 1 to 7. */
  colors?: readonly (number | undefined)[]
}

/** Round the charts of one element. The views read it, so no widget has to hand it on. */
export const ChartLookContext = createContext<ChartLook>({})
export const useChartLook = () => useContext(ChartLookContext)

const TITLE_ROOM = 18
const LETTER = 6.2

interface Box {
  x?: number
  y?: number
  width?: number
  height?: number
}

/** The title along an axis. One too long for it is cut, and shows whole on hover and to a screen reader. */
function AxisTitle({ viewBox, text, side, part = side }: { viewBox?: Box; text: string; side: "x" | "y"; part?: "x" | "y" }) {
  const { x = 0, y = 0, width = 0, height = 0 } = viewBox ?? {}
  const most = Math.max(4, Math.floor((side === "x" ? width : height) / LETTER))
  const shown = text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text
  const at = side === "x" ? `translate(${x + width / 2} ${y + height - 4})` : `translate(${x + 11} ${y + height / 2}) rotate(-90)`
  return (
    <text data-part={`${part}_title`} transform={at} textAnchor="middle" className="fill-ink-muted text-xs font-semibold">
      <title>{text}</title>
      {shown}
    </text>
  )
}

/** What an axis across the bottom takes from the look. */
export function acrossProps({ xTitle, xLabels = true }: ChartLook, height = 30, part: "x" | "y" = "x") {
  return {
    tick: xLabels,
    height: (xLabels ? height : 4) + (xTitle ? TITLE_ROOM : 0),
    label: xTitle ? <AxisTitle text={xTitle} side="x" part={part} /> : undefined,
  }
}

/** What an axis up the side takes from the look. */
export function upProps({ yTitle, yLabels = true }: ChartLook, width = AXIS_WIDTH) {
  return {
    tick: yLabels,
    width: (yLabels ? width : 4) + (yTitle ? TITLE_ROOM : 0),
    label: yTitle ? <AxisTitle text={yTitle} side="y" /> : undefined,
  }
}

/** A value written on the chart, short as on the axis. */
export const VALUE_LABEL = { position: "top", formatter: axisTick, className: "fill-ink-heading", fontSize: 11 } as const

/** Room over the highest point for its value. */
export const VALUE_ROOM = 18

/** The colour of a series: the one chosen for it, or its own. */
export const seriesColor = (look: ChartLook, index: number) => `var(--chart-${look.colors?.[index] ?? (index % 7) + 1})`
