import { createContext, useContext, useEffect, useState } from "react"

// Inside the off-screen print copy (PDF, and the pictures in Word and PowerPoint) charts are drawn
// without their grow-in animation: hidden off-screen, the animation never runs, and the bars,
// lines and slices stayed empty. The canvas keeps its animation.
export const StaticChartsContext = createContext(false)

/** Long enough for a chart to grow in once. PROPOSED (R-35). */
const GROW_IN_MS = 1600

/** Whether this chart animates: once, when it first shows, and never inside the print copy. A chart that is
 *  drawn again, as while a chat reply streams or a report is saved, stays as it is: growing in each time was
 *  seen as a flicker (owner request 2026-12-23). */
export function useChartAnimation(): boolean {
  const still = useContext(StaticChartsContext)
  const [grown, setGrown] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setGrown(true), GROW_IN_MS)
    return () => clearTimeout(timer)
  }, [])
  return !still && !grown
}
