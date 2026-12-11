import { createContext, useContext } from "react"

// Inside the off-screen print copy (PDF, and the pictures in Word and PowerPoint) charts are drawn
// without their grow-in animation: hidden off-screen, the animation never runs, and the bars,
// lines and slices stayed empty. The canvas keeps its animation.
export const StaticChartsContext = createContext(false)

/** Whether this chart animates: false inside the print copy. */
export function useChartAnimation(): boolean {
  return !useContext(StaticChartsContext)
}
