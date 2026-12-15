import { useEffect, useMemo, useRef, useState } from "react"
import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo"
import type { Feature, FeatureCollection, Geometry } from "geojson"

import { cn } from "cn"
import { ClaimValue } from "@/components/ui/claim-value"

// Choropleth world map: country shapes from world-atlas (Natural Earth 110m, public domain),
// converted with topojson-client and drawn as SVG paths with d3-geo's Natural Earth projection.
// Owner decision 2026-12-07: these three libraries are approved (R-40) and imported only here
// (R-28). The shapes file (about 100 KB) loads lazily, the first time a map is shown.
//
// Presentational (R-27): which shape is which economy, the values, shades and texts come in as
// props. Meaning is not carried by colour alone (R-20): shaded countries are focusable and named,
// the focused or hovered one is spelled out under the map with its value (ClaimValue, R-01), the
// legend gives each shade's range, and the widget adds a data table (R-06).
//
// PROPOSED (R-35): five shades from pale to strong (dark on a light card, light on a dark one) built from tokens (--accent-blue at 25% and 55%
// on the card, --chart-1, a 50/50 mix of --chart-1 and --brand-ink, --brand-ink); countries without data in
// --muted; borders in --card at 0.6px; a 2px --ring outline on the active country.
export const GEO_SHADES = [
  "color-mix(in srgb, var(--accent-blue) 25%, var(--card))",
  "color-mix(in srgb, var(--accent-blue) 55%, var(--card))",
  "var(--chart-1)",
  "color-mix(in srgb, var(--chart-1) 50%, var(--brand-ink))",
  "var(--brand-ink)",
]

type CountryFeature = Feature<Geometry, { name?: string }>

let shapesPromise: Promise<CountryFeature[]> | null = null
function loadShapes(): Promise<CountryFeature[]> {
  shapesPromise ??= Promise.all([
    import("world-atlas/countries-110m.json"),
    import("topojson-client"),
  ]).then(([countries, topojson]) => {
    // The JSON module's default export is the TopoJSON topology.
    const topology = (countries.default ?? countries) as unknown as Parameters<typeof topojson.feature>[0] & {
      objects: { countries: Parameters<typeof topojson.feature>[1] }
    }
    const collection = topojson.feature(topology, topology.objects.countries) as unknown as FeatureCollection<
      Geometry,
      { name?: string }
    >
    // Antarctica (010) takes a lot of room and carries no economy data.
    return collection.features.filter((f) => String(f.id) !== "010")
  })
  return shapesPromise
}

export interface GeoMapValue {
  /** The economy key the shapes are matched on (for example ISO3 KEN). */
  key: string
  code: string
  name: string
  value: number
  /** Shade index from 0 to 4. */
  bin: number
}

export interface GeoMapBin {
  index: number
  from: number
  to: number
}

export function GeoMap({
  values,
  bins,
  shapeKey,
  zoomToData,
  ariaLabel,
  labels,
  stack = false,
}: {
  /** Stacked: each part takes the height it needs and the map at least 8rem, so in a small box the parts
   *  never run over each other (the box scrolls). Otherwise the map fills what the box leaves. */
  stack?: boolean
  values: GeoMapValue[]
  bins: GeoMapBin[]
  /** The economy key of a shape, from its id and name; undefined for a shape that is not one. */
  shapeKey: (id: string | number | undefined, name: string | undefined) => string | undefined
  /** Fit the map to the countries with data instead of the whole world. */
  zoomToData: boolean
  ariaLabel: string
  labels: {
    loading: string
    failed: string
    noData: string
    legend: string
    hint: string
    country: (name: string, code: string) => string
  }
}) {
  const [shapes, setShapes] = useState<CountryFeature[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    loadShapes().then(
      (features) => live && setShapes(features),
      () => live && setFailed(true)
    )
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    const element = box.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width: Math.round(width), height: Math.round(height) })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const byKey = useMemo(() => new Map(values.map((v) => [v.key, v])), [values])

  const drawn = useMemo(() => {
    if (!shapes || size.width < 10 || size.height < 10) return null
    const keyed = shapes.map((feature) => ({
      feature,
      key: shapeKey(feature.id, feature.properties?.name),
    }))
    const withData = keyed.filter((s) => s.key !== undefined && byKey.has(s.key))
    const target: GeoPermissibleObjects =
      zoomToData && withData.length > 0
        ? { type: "FeatureCollection", features: withData.map((s) => s.feature) }
        : { type: "FeatureCollection", features: shapes }
    const pad = Math.max(6, Math.min(size.width, size.height) * 0.04)
    const projection = geoNaturalEarth1().fitExtent(
      [
        [pad, pad],
        [size.width - pad, size.height - pad],
      ],
      target
    )
    const path = geoPath(projection)
    return keyed.map(({ feature, key }, index) => ({
      id: `${String(feature.id ?? feature.properties?.name ?? index)}-${index}`,
      key,
      d: path(feature) ?? "",
    }))
  }, [shapes, size, shapeKey, byKey, zoomToData])

  const active = activeKey ? byKey.get(activeKey) : undefined

  return (
    <div className={cn("flex flex-col gap-2", stack ? "flex-1" : "h-full min-h-0")}>
      <div ref={box} className={cn("relative flex-1 overflow-hidden rounded-[var(--widget-radius-inner)] bg-page", stack ? "min-h-32" : "min-h-0")}>
        {failed ? (
          <p className="absolute inset-0 grid place-items-center text-xs text-ink-muted">{labels.failed}</p>
        ) : !drawn ? (
          <p className="absolute inset-0 grid place-items-center text-xs text-ink-muted">{labels.loading}</p>
        ) : (
          <svg
            role="group"
            aria-label={ariaLabel}
            width={size.width}
            height={size.height}
            viewBox={`0 0 ${size.width} ${size.height}`}
            className="nodrag absolute inset-0 block"
            onMouseLeave={() => setActiveKey(null)}
          >
            {/* Countries without data first, so shaded borders and the active outline sit on top. */}
            {drawn
              .filter((s) => !s.key || !byKey.has(s.key))
              .map((s) => (
                <path key={s.id} d={s.d} aria-hidden fill="var(--muted)" stroke="var(--card)" strokeWidth={0.6} />
              ))}
            {drawn
              .filter((s) => s.key && byKey.has(s.key))
              .sort((a, b) => Number(a.key === activeKey) - Number(b.key === activeKey))
              .map((s) => {
                const datum = byKey.get(s.key as string) as GeoMapValue
                const isActive = s.key === activeKey
                return (
                  <path
                    key={s.id}
                    d={s.d}
                    role="button"
                    tabIndex={0}
                    aria-label={labels.country(datum.name, datum.code)}
                    fill={GEO_SHADES[datum.bin] ?? GEO_SHADES[0]}
                    stroke={isActive ? "var(--ring)" : "var(--card)"}
                    strokeWidth={isActive ? 2 : 0.6}
                    className="cursor-default outline-none"
                    onMouseEnter={() => setActiveKey(datum.key)}
                    onFocus={() => setActiveKey(datum.key)}
                    onBlur={() => setActiveKey(null)}
                  />
                )
              })}
          </svg>
        )}
      </div>

      <p aria-live="polite" className="min-h-5 text-xs text-ink-muted">
        {active ? (
          <>
            <span className="font-semibold text-ink-heading">{labels.country(active.name, active.code)}</span>
            {": "}
            <span className="font-bold text-ink-heading">
              <ClaimValue value={active.value} />
            </span>
          </>
        ) : (
          labels.hint
        )}
      </p>

      {bins.length ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
          <span className="sr-only">{labels.legend}</span>
          {bins.map((bin) => (
            <span key={bin.index} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-3 rounded-[3px]" style={{ background: GEO_SHADES[bin.index] }} />
              <span>
                <ClaimValue value={round(bin.from)} />
                {" – "}
                <ClaimValue value={round(bin.to)} />
              </span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn("size-3 rounded-[3px] bg-muted")} />
            {labels.noData}
          </span>
        </div>
      ) : null}
    </div>
  )
}

// Legend edges are computed, so they can have long decimals: keep two decimals.
function round(value: number) {
  return Math.round(value * 100) / 100
}
