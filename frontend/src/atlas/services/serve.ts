import { isLive, type ServiceName } from "./config";
import { NoFixtureError } from "./errors";

/**
 * Runs the live call when the service is switched on, otherwise the fixture. A service function
 * is one line: `return serve("reports", "getReport", () => apiFetch(...), () => fixture)`.
 * With no fixture given, fixture mode throws NoFixtureError (the UI keeps using its store).
 */
export async function serve<T>(
  service: ServiceName,
  operation: string,
  live: () => Promise<T>,
  fixture?: () => T | Promise<T>
): Promise<T> {
  if (isLive(service)) return live();
  if (!fixture) throw new NoFixtureError(`${service}.${operation}`);
  return fixture();
}

/** Path segment for an id. */
export const seg = (id: string) => encodeURIComponent(id);
