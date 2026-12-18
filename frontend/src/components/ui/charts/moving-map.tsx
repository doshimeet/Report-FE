import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react"
import { Map as Mapbox, type ExpressionSpecification, type StyleSpecification } from "mapbox-gl"
import "mapbox-gl/dist/mapbox-gl.css"

import { heatShade } from "./heat-map"
import { loadShapes, type CountryFeature } from "./geo-shapes"
import styles from "./moving-map.module.css"

// A tilted world map that glides sideways without end: countries rise and brighten with their value.
// Drawn by Mapbox GL (owner request 2026-12-18, on the team's licence; R-40) from the app's own country
// shapes, so no country is named. Each visit that starts it counts as one map load on the Mapbox account. The only file that imports Mapbox (R-28).
const CENTRE = { lng: 22, lat: 14 }
const TILT = 42
/** Degrees of longitude a second. */
const SPEED = 2.4
/** The height of a value of 1, in metres on the ground. */
const TALLEST = 1_900_000
const RISE_MS = 1600

export interface MapPlace {
  name: string
  figure: string
  at: readonly [longitude: number, latitude: number]
  /** Set higher, to clear the countries that rise around it. */
  high?: boolean
}

// Mapbox takes plain colours only, so the theme's are read off the page as it draws them.
function plainColour(host: HTMLElement, colour: string): string {
  const probe = document.createElement("i")
  probe.style.color = colour
  host.append(probe)
  const computed = getComputedStyle(probe).color
  probe.remove()
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1
  const pen = canvas.getContext("2d", { willReadFrequently: true })
  if (!pen) return computed
  pen.fillStyle = computed
  pen.fillRect(0, 0, 1, 1)
  const [r, g, b] = pen.getImageData(0, 0, 1, 1).data
  return `rgb(${r}, ${g}, ${b})`
}

type Ring = [number, number][]

// The shapes are joined over the 180th meridian, so a ring there steps from 180 to -180. On a flat map that
// draws a band right across the world; carried on past 180 instead, the ring stays whole.
function unwrapped(ring: number[][]): Ring {
  let turn = 0
  return ring.map(([lng, lat], index) => {
    const step = index > 0 ? lng - ring[index - 1][0] : 0
    if (step > 180) turn -= 360
    else if (step < -180) turn += 360
    return [lng + turn, lat]
  })
}

function polygonsOf({ geometry }: CountryFeature): Ring[][] {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : []
  return polygons.map((rings) => rings.map(unwrapped))
}

const grid = (): [number, number][][] => [
  ...Array.from({ length: 24 }, (_, i) => [[-180 + i * 15, -80], [-180 + i * 15, 84]] as [number, number][]),
  ...Array.from({ length: 11 }, (_, i) => [[-180, -75 + i * 15], [180, -75 + i * 15]] as [number, number][]),
]

const lineData = (coordinates: [number, number][][]) =>
  ({ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates } }) as const

type Data = { band: number | undefined; rise: number }

function paint(host: HTMLElement) {
  const shade = [0, 1, 2, 3, 4].map((band) => plainColour(host, heatShade(band)))
  const none = plainColour(host, "var(--muted)")
  const faded = plainColour(host, "color-mix(in srgb, var(--accent-blue) 12%, var(--card))")
  const colour: ExpressionSpecification = [
    "case",
    ["boolean", ["feature-state", "faded"], false],
    faded,
    ["match", ["get", "band"], 0, shade[0], 1, shade[1], 2, shade[2], 3, shade[3], 4, shade[4], none],
  ]
  return { colour, line: plainColour(host, "var(--card)"), grid: plainColour(host, "var(--accent-blue)") }
}

function styleOf(shapes: CountryFeature[], data: Data[], host: HTMLElement): StyleSpecification {
  const { colour, line, grid: gridColour } = paint(host)
  const polygons = shapes.map(polygonsOf)
  return {
    version: 8,
    // Mapbox draws a globe at this zoom unless told otherwise.
    projection: { name: "mercator" },
    light: { anchor: "viewport", color: "#ffffff", intensity: 0.45, position: [1.3, 200, 35] },
    sources: {
      countries: {
        type: "geojson",
        tolerance: 0.2,
        data: {
          type: "FeatureCollection",
          features: polygons.map((coordinates, id) => ({
            type: "Feature",
            id,
            geometry: { type: "MultiPolygon", coordinates },
            properties: { band: data[id].band ?? -1, rise: data[id].rise },
          })),
        },
      },
      borders: { type: "geojson", tolerance: 0.2, data: lineData(polygons.flat(2)) },
      grid: { type: "geojson", data: lineData(grid()) },
    },
    layers: [
      { id: "grid", type: "line", source: "grid", paint: { "line-color": gridColour, "line-opacity": 0.1, "line-width": 1 } },
      { id: "land", type: "fill", source: "countries", paint: { "fill-color": colour, "fill-antialias": false } },
      { id: "borders", type: "line", source: "borders", paint: { "line-color": line, "line-width": 0.9 } },
      {
        id: "rise",
        type: "fill-extrusion",
        source: "countries",
        filter: [">", ["get", "rise"], 0],
        paint: {
          "fill-extrusion-color": colour,
          "fill-extrusion-height": ["*", ["get", "rise"], TALLEST, ["number", ["feature-state", "grown"], 0]],
          "fill-extrusion-opacity": 0.96,
        },
      },
    ],
  }
}

export function MovingMap({
  token,
  dataOf,
  lit,
  places,
  moving,
  still,
  ariaLabel,
  onFail,
}: {
  /** The public Mapbox token. */
  token: string
  /** The band of a shape (undefined without data) and how far it rises, from 0 to 1. */
  dataOf: (id: string | number | undefined, name: string | undefined) => Data
  /** The band to bring forward, or null for all of them. */
  lit: number | null
  places: readonly MapPlace[]
  /** False stops the glide. */
  moving: boolean
  /** Reduced motion: nothing glides or rises by itself. */
  still: boolean
  ariaLabel: string
  /** The browser cannot draw it, Mapbox refused the token, or the shapes did not load. */
  onFail: () => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const labels = useRef<HTMLUListElement>(null)
  const map = useRef<Mapbox | null>(null)
  const bands = useRef<(number | undefined)[]>([])
  const drag = useRef<{ x: number; at: number } | null>(null)
  /** Degrees a second left over from a drag, which dies away into the glide. */
  const push = useRef(0)
  // Read by the frame loop, which outlives the render it was started in.
  const now = useRef({ lit, moving, still, onFail })
  useEffect(() => {
    now.current = { lit, moving, still, onFail }
  })

  const fade = (band: number | null) => {
    if (!map.current?.getSource("countries")) return
    bands.current.forEach((own, id) => map.current?.setFeatureState({ source: "countries", id }, { faded: band !== null && own !== band }))
  }

  useEffect(() => {
    const box = host.current
    if (!box) return
    let gone = false
    let frame = 0
    let stop = () => {}

    loadShapes()
      .then((shapes) => {
        if (gone) return
        const data = shapes.map((shape) => dataOf(shape.id, shape.properties?.name))
        bands.current = data.map((one) => one.band)
        const zoom = () => Math.max(1.2, Math.log2((box.clientWidth * 1.22) / 512))
        const made = new Mapbox({
          container: box,
          accessToken: token,
          style: styleOf(shapes, data, box),
          center: CENTRE,
          zoom: zoom(),
          pitch: TILT,
          minZoom: 0,
          // The page scrolls over it, so the map takes no wheel, pinch or key. Dragging is handled below.
          interactive: false,
          attributionControl: false,
          fadeDuration: 0,
          performanceMetricsCollection: false,
        })
        map.current = made
        // A refused token leaves the map blank, so the flat one takes its place.
        made.on("error", ({ error }) => {
          const { status } = error as Error & { status?: number }
          if (!gone && (status === 401 || status === 403 || /access token/i.test(error.message))) now.current.onFail()
        })
        // The picture is described by its label; the canvas itself has nothing to tell or focus.
        made.getCanvas().removeAttribute("tabindex")
        made.getCanvas().setAttribute("aria-hidden", "true")
        made.getCanvas().removeAttribute("role")

        const grow = (part: number) =>
          data.forEach(({ rise }, id) => rise > 0 && made.setFeatureState({ source: "countries", id }, { grown: part }))
        const place = () => {
          const centre = made.getCenter().lng
          places.forEach(({ at }, index) => {
            const label = labels.current?.children[index] as HTMLElement | undefined
            if (!label) return
            // The copy of the place nearest the middle: the world repeats sideways.
            const { x, y } = made.project([at[0] + 360 * Math.round((centre - at[0]) / 360), at[1]])
            label.style.transform = `translate(${x}px, ${y}px)`
          })
        }

        let seen = false
        let last = 0
        let grown = 0
        const tick = (time: number) => {
          frame = 0
          if (!seen || document.hidden) return
          // After a pause the first step is a small one, not a jump.
          const passed = Math.min(50, last ? time - last : 16)
          last = time
          const { moving, still } = now.current
          if (grown < 1) {
            grown = still ? 1 : Math.min(1, grown + passed / RISE_MS)
            grow(1 - (1 - grown) ** 3)
          }
          if (!drag.current) {
            push.current *= 0.94
            if (Math.abs(push.current) < 0.1) push.current = 0
            const speed = (moving && !still ? SPEED : 0) + push.current
            if (speed) made.jumpTo({ center: [made.getCenter().lng + (speed * passed) / 1000, CENTRE.lat] })
          }
          place()
          frame = requestAnimationFrame(tick)
        }
        const wake = () => {
          last = 0
          if (!frame && seen) frame = requestAnimationFrame(tick)
        }
        const watcher = new IntersectionObserver(
          ([entry]) => {
            seen = entry.isIntersecting
            wake()
          },
          { threshold: 0.2 }
        )
        const sizer = new ResizeObserver(() => {
          made.resize()
          made.jumpTo({ zoom: zoom() })
          place()
        })
        // The theme and the dark mode are set on <html>.
        const themes = new MutationObserver(() => {
          const next = paint(box)
          made.setPaintProperty("land", "fill-color", next.colour)
          made.setPaintProperty("rise", "fill-extrusion-color", next.colour)
          made.setPaintProperty("borders", "line-color", next.line)
          made.setPaintProperty("grid", "line-color", next.grid)
        })
        made.once("load", () => {
          if (gone) return
          box.parentElement?.setAttribute("data-ready", "true")
          fade(now.current.lit)
          watcher.observe(box)
          sizer.observe(box)
          themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] })
        })
        made.getCanvas().addEventListener("webglcontextlost", () => !gone && now.current.onFail())
        document.addEventListener("visibilitychange", wake)
        stop = () => {
          document.removeEventListener("visibilitychange", wake)
          watcher.disconnect()
          sizer.disconnect()
          themes.disconnect()
          made.remove()
          map.current = null
        }
      })
      .catch(() => !gone && now.current.onFail())

    return () => {
      gone = true
      cancelAnimationFrame(frame)
      stop()
    }
  }, [token, dataOf, places])

  useEffect(() => fade(lit), [lit])

  // Dragging moves the map sideways only. A finger moving up or down still scrolls the page (touch-action).
  const onDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !map.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, at: event.timeStamp }
    push.current = 0
  }
  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const from = drag.current
    const made = map.current
    if (!from || !made) return
    const moved = -((event.clientX - from.x) * 360) / (512 * 2 ** made.getZoom())
    made.jumpTo({ center: [made.getCenter().lng + moved, CENTRE.lat] })
    push.current = Math.max(-90, Math.min(90, (moved / Math.max(8, event.timeStamp - from.at)) * 1000))
    drag.current = { x: event.clientX, at: event.timeStamp }
  }
  const onUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Held still before letting go, or no motion wanted: it stays where it was put.
    if (still || (drag.current && event.timeStamp - drag.current.at > 80)) push.current = 0
    drag.current = null
  }

  return (
    <div
      className={styles.stage}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div ref={host} className={styles.canvas} />
      {/* The description stands apart from the canvas, which holds the Mapbox logo and its link. */}
      <p className="sr-only">{ariaLabel}</p>
      <ul ref={labels} aria-hidden className={styles.places}>
        {places.map(({ name, figure, high }) => (
          <li key={name} data-high={high || undefined}>
            <p>
              <strong>{figure}</strong>
              <span>{name}</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
