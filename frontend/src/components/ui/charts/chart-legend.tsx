import { useCallback, useState, type ComponentProps } from "react"

import { ChartLegendContent } from "@/components/ui/chart"

const MARGIN = 5

/**
 * The room a chart keeps under it for its legend. Recharts measures the legend as it is on the screen, so on a
 * canvas zoomed out it kept too little and the legend covered the labels of the axis (owner report 2026-12-23).
 * Here the height is that of the layout, at any zoom: the margin holds the legend, which hangs in it.
 */
export function useLegendRoom(shown = true, top = MARGIN) {
  const [height, setHeight] = useState(0)
  const boxRef = useCallback((box: HTMLDivElement | null) => {
    if (!box) return
    const read = () => setHeight(box.offsetHeight)
    read()
    const watch = new ResizeObserver(read)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  return { boxRef, margin: { top, right: MARGIN, left: MARGIN, bottom: MARGIN + (shown ? height : 0) } }
}

/** The legend of a chart that has useLegendRoom. */
export function HangingLegend({ boxRef, ...content }: ComponentProps<typeof ChartLegendContent> & { boxRef: (box: HTMLDivElement | null) => void }) {
  return (
    <div ref={boxRef} className="absolute inset-x-0 top-0">
      <ChartLegendContent {...content} />
    </div>
  )
}
