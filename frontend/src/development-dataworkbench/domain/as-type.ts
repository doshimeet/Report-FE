// Pure TypeScript: no React in the domain layer (R-28).

// The name `type` had until 2026-12-24 (owner request).
const BEFORE = "kind";

/**
 * Given to JSON.parse, it reads what was written with the older name: an API that is not updated yet, a report
 * kept in the browser, or report JSON copied earlier.
 */
export function asType(_key: string, value: unknown): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
  const { [BEFORE]: type, ...rest } = value as Record<string, unknown>;
  return typeof type === "string" && !("type" in rest) ? { type, ...rest } : value;
}
