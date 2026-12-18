import { useEffect, useMemo, useState, type CSSProperties } from "react"
import { geoNaturalEarth1, geoPath } from "d3-geo"

import { GEO_SHADES } from "./geo-map"
import { loadShapes, type CountryFeature } from "./geo-shapes"
import styles from "./heat-map.module.css"

// A picture of the whole world, each country shaded by its band, with a few figures set in the oceans.
// For the landing page: it names no country. The widget's map (geo-map.tsx) is the one to read values from.
const WIDTH = 1000
const HEIGHT = 470

type Place = readonly [longitude: number, latitude: number]

export interface HeatMapNote {
  name: string
  figure: string
  /** Where the figure stands, and the place its line points to, if any. */
  at: Place
  to?: Place
}

/** Band 0 takes the strongest shade, so the few countries at the low end are the ones that stand out. */
export const heatShade = (band: number) => GEO_SHADES[GEO_SHADES.length - 1 - band]

export function HeatMap({
  bandOf,
  lit,
  notes,
  ariaLabel,
}: {
  /** The band of a shape, from its id and name; undefined without data. */
  bandOf: (id: string | number | undefined, name: string | undefined) => number | undefined
  /** The band to bring forward, or null for all of them. */
  lit: number | null
  notes: readonly HeatMapNote[]
  ariaLabel: string
}) {
  const [shapes, setShapes] = useState<CountryFeature[]>([])
  useEffect(() => {
    let live = true
    // Without the shapes the figures and the legend still stand on their own.
    loadShapes().then((features) => live && setShapes(features), () => {})
    return () => {
      live = false
    }
  }, [])

  const { countries, project } = useMemo(() => {
    const projection = geoNaturalEarth1()
    // Without Antarctica the whole globe would leave a third of the picture empty.
    if (shapes.length > 0) projection.fitExtent([[4, 4], [WIDTH - 4, HEIGHT - 4]], { type: "FeatureCollection", features: shapes })
    const path = geoPath(projection)
    return {
      project: (place: Place) => projection([place[0], place[1]]) ?? [0, 0],
      countries: shapes.map((feature, index) => ({
        key: index,
        d: path(feature) ?? "",
        band: bandOf(feature.id, feature.properties?.name),
        // West to east, the order the shades come in.
        turn: Math.max(0, path.centroid(feature)[0] / WIDTH) || 0,
      })),
    }
  }, [shapes, bandOf])

  return (
    <div className={styles.map} data-ready={shapes.length > 0}>
      <svg role="img" aria-label={ariaLabel} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        {countries.map(({ key, d, band, turn }) => (
          <path
            key={key}
            d={d}
            className={styles.country}
            data-dim={lit !== null && band !== lit ? "" : undefined}
            style={{ "--shade": band === undefined ? "var(--muted)" : heatShade(band), "--turn": turn } as CSSProperties}
          />
        ))}
        {shapes.length > 0
          ? notes.map(({ name, at, to }) => {
              if (!to) return null
              const [x1, y1] = project(at)
              const [x2, y2] = project(to)
              return (
                <g key={name} className={styles.pointer}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} />
                  <circle cx={x2} cy={y2} r={4.5} />
                </g>
              )
            })
          : null}
      </svg>
      <ul className={styles.notes}>
        {notes.map(({ name, figure, at }) => {
          const [x, y] = project(at)
          return (
            <li key={name} style={{ "--x": `${(x / WIDTH) * 100}%`, "--y": `${(y / HEIGHT) * 100}%` } as CSSProperties}>
              <strong>{figure}</strong>
              <span>{name}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
