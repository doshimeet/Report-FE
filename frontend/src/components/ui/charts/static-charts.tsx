import { createContext, useContext, useEffect, useState } from "react"

// Inside the off-screen print copy (PDF, and the pictures in Word and PowerPoint) charts are drawn
// without their grow-in animation: hidden off-screen, the animation never runs, and the bars,
// lines and slices stayed empty. The canvas keeps its animation.
export const StaticChartsContext = createContext(false)

/** Round a widget the person has just seen elsewhere, as one added from the chat: its charts are there at once. */
export const SeenChartsContext = createContext(false)

/** Long enough for a chart to grow in once. PROPOSED (R-35). */
const GROW_IN_MS = 1600

/** Whether this chart animates: once, when it first shows, and never inside the print copy. A chart that is
 *  drawn again, as while a chat reply streams or a report is saved, stays as it is: growing in each time was
 *  seen as a flicker (owner request 2026-12-23). */
export function useChartAnimation(): boolean {
  const still = useContext(StaticChartsContext)
  const seen = useContext(SeenChartsContext)
  const [grown, setGrown] = useState(seen)
  useEffect(() => {
    const timer = setTimeout(() => setGrown(true), GROW_IN_MS)
    return () => clearTimeout(timer)
  }, [])
  return !still && !grown
}
