import type { Feature, FeatureCollection, Geometry } from "geojson"

// The country shapes of both maps, loaded once, the first time a map is shown.
export type CountryFeature = Feature<Geometry, { name?: string }>

let shapesPromise: Promise<CountryFeature[]> | null = null
export function loadShapes(): Promise<CountryFeature[]> {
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
