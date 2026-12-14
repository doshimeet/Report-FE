/**
 * Axis numbers written short, so a large figure fits the axis instead of being cut off:
 * 27,811,517,000,000 is drawn as 27.8T and 1,500 as 1.5K. Small numbers stay as they are.
 */
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 })

export function axisTick(value: unknown): string {
  return typeof value === "number" ? compact.format(value) : String(value)
}

/** Room for the widest short tick, such as "-27.8T". */
export const AXIS_WIDTH = 44
