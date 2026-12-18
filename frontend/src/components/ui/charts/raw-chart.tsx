// A statistical chart drawn by RAWGraphs (box plot, violin, beeswarm, hexbin, contour). RAWGraphs and
// d3 are loaded only when such a chart is first shown, so pages without one do not carry them.

import { useEffect, useRef, useState } from "react"
import type { DataType, Mapping } from "@rawgraphs/rawgraphs-core"

export type RawChartId = "boxplot" | "violinplot" | "beeswarm" | "hexagonalBinning" | "contourPlot"

// RAWGraphs draws in its own colours and number format, and gives its parts ids, which would repeat
// with two charts on a page. This brings the drawing in line with the app's other charts.
function restyle(root: Element, width: number, color?: string, formatValue?: (value: unknown) => string) {
  for (const label of root.querySelectorAll('[id$="axis"] > text')) if (color) label.remove()
  if (formatValue) {
    for (const tick of root.querySelectorAll<SVGGElement & { __data__?: unknown }>('[id="y axis"] .tick')) {
      const text = tick.querySelector("text")
      if (text) text.textContent = formatValue(tick.__data__)
    }
  }
  // A long name is cut to the room its tick has, and given whole on hover.
  const names = [...root.querySelectorAll('[id="x axis"] .tick text')]
  const room = Math.max(4, Math.floor(width / Math.max(1, names.length) / 6))
  for (const text of names) {
    const full = text.textContent ?? ""
    if (full.length <= room) continue
    text.textContent = `${full.slice(0, room - 1)}…`
    const title = document.createElementNS("http://www.w3.org/2000/svg", "title")
    title.textContent = full
    text.append(title)
  }
  for (const part of root.querySelectorAll("*")) {
    part.removeAttribute("id")
    if (!color) continue
    for (const name of ["fill", "stroke"]) {
      const paint = part.getAttribute(name)
      if (!paint || paint === "none" || paint === "currentColor") continue
      if (paint !== "transparent") part.setAttribute(name, color)
      // The median line is drawn in the background's colour, so it needs one that shows on the box.
      else if (name === "stroke") part.setAttribute(name, "var(--card)")
    }
  }
}

export function RawChartView({
  chart,
  rows,
  dataTypes,
  mapping,
  visualOptions,
  color,
  formatValue,
  ariaLabel,
  failedText,
}: {
  chart: RawChartId
  rows: Record<string, unknown>[]
  dataTypes: Record<string, DataType>
  mapping: Mapping
  visualOptions?: Record<string, unknown>
  /** One colour for every mark, instead of RAWGraphs' own. Also leaves out its axis titles. */
  color?: string
  /** Writes the numbers of the value axis. */
  formatValue?: (value: unknown) => string
  ariaLabel: string
  /** Shown when the chart could not be loaded or drawn. Without it, the error itself is. */
  failedText?: string
}) {
  const node = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  // The chart is drawn at the size of its box, and again when the box is resized.
  useEffect(() => {
    const el = node.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width > 0 && height > 0) setSize({ width: Math.floor(width), height: Math.floor(height) })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const el = node.current
    if (!el || !size) return
    let cancelled = false
    void Promise.all([import("@rawgraphs/rawgraphs-core"), import("@rawgraphs/rawgraphs-charts")])
      .then(([core, charts]) => {
        if (cancelled) return
        core
          .chart(charts[chart], {
            data: rows,
            // RAWGraphs fills in the dimensions left out, on the object it is given.
            mapping: { ...mapping },
            dataTypes,
            visualOptions: { ...size, background: "transparent", ...visualOptions },
          })
          .renderToDOM(el)
        restyle(el, size.width - 60, color, formatValue)
        setError(null)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
    }
  }, [chart, rows, dataTypes, mapping, visualOptions, color, formatValue, size])

  return (
    <div className="relative h-full w-full" role="img" aria-label={ariaLabel}>
      <div ref={node} className="absolute inset-0 text-ink-muted" />
      {error ? <p className="absolute inset-0 p-2 text-sm text-error">{failedText ?? error}</p> : null}
    </div>
  )
}
