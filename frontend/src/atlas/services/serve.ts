import { DATA_MODE, isLive, type ServiceName } from "./config";
import { NoFixtureError } from "./errors";

/**
 * Runs the live call when the service is switched on, otherwise the fixture. A service function
 * is one line: `return serve("reports", "getReport", () => apiFetch(...), () => fixture)`.
 * With no fixture given, fixture mode throws NoFixtureError (the UI keeps using its store).
 * In live mode the fixture is never used: a failing call throws, and the screen shows the error.
 */
export async function serve<T>(
  service: ServiceName,
  operation: string,
  live: () => Promise<T>,
  fixture?: () => T | Promise<T>
): Promise<T> {
  if (DATA_MODE === "live" || isLive(service)) return live();
  if (!fixture) throw new NoFixtureError(`${service}.${operation}`);
  return fixture();
}

/** Path segment for an id. */
export const seg = (id: string) => encodeURIComponent(id);
