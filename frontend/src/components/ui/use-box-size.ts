import { useLayoutEffect, useState, type RefObject } from "react"
import { flushSync } from "react-dom"

export interface BoxSize {
  width: number
  height: number
}

// The space inside a box, before any CSS scale on it or around it: the canvas and the report beside the chat are
// drawn zoomed, and getBoundingClientRect gives the zoomed size.
function inside(box: HTMLElement): BoxSize {
  const style = getComputedStyle(box)
  const less = (...sides: string[]) => sides.reduce((sum, side) => sum + (parseFloat(side) || 0), 0)
  // Rounded down: clientWidth makes 340.5 into 341, and what is drawn half a pixel too wide gives the widget round it
  // scrollbars, which change the size again (owner report 2026-12-31: flicker at some sizes of a widget).
  const whole = (client: number, exact: string, padding: number) =>
    Math.max(0, Math.floor(Math.min(client, parseFloat(exact) || client) - padding))
  return {
    width: whole(box.clientWidth, style.width, less(style.paddingLeft, style.paddingRight)),
    height: whole(box.clientHeight, style.height, less(style.paddingTop, style.paddingBottom)),
  }
}

/**
 * The size of a box, for what is drawn to fit it (owner request 2026-12-28: no flicker). It is known before the
 * first draw is seen, and a new size is drawn in the same frame as the box takes it, so nothing shows empty or at
 * the old size first. Null until the box is there.
 */
export function useBoxSize(ref: RefObject<HTMLElement | null>): BoxSize | null {
  const [size, setSize] = useState<BoxSize | null>(null)
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    let last: BoxSize | null = null
    const read = () => {
      const now = inside(box)
      if (last && last.width === now.width && last.height === now.height) return false
      last = now
      return true
    }
    read()
    setSize(last)
    const observer = new ResizeObserver(() => {
      if (read()) flushSync(() => setSize(last))
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [ref])
  return size
}
