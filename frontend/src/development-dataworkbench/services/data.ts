// The Data360 data call and the indicator lookups (docs/api/data360-integration.md, sections 4 and 5).
// The backend answers them from the Data360 MCP server; the browser never calls the MCP itself.
// No fixtures: in fixture mode the screens keep their sample data (R-37).

import { LONG_CALL_MS, apiFetch } from "./http";
import { seg, serve } from "./serve";
import type { Computation, ComputeQuery, Coverage, DataEstimate, DataQuery, DataResult, IndicatorDetail, IndicatorKey } from "./types";

/**
 * D1: the one data call. Every chart, table, stat card and map is filled from it. No data at all is
 * not an error: `series` is empty.
 */
export function queryData(query: DataQuery, signal?: AbortSignal): Promise<DataResult> {
  return serve("data", "queryData", () => apiFetch("/data/query", { limitMs: LONG_CALL_MS, method: "POST", body: query, signal }));
}

/** About how many values a query reads and how long it takes. Quick: nothing is read yet. */
export function estimateData(query: DataQuery, signal?: AbortSignal): Promise<DataEstimate> {
  return serve("data", "estimateData", () => apiFetch("/data/estimate", { method: "POST", body: query, signal }));
}

/** New figures worked out from the figures a report holds. An API that is not updated yet answers 404. */
export function computeData(query: ComputeQuery): Promise<Computation> {
  return serve("data", "computeData", () => apiFetch("/data/compute", { method: "POST", body: query }));
}

/** L3: the indicator's metadata, for the evidence panel and the widget's citation. */
export function getIndicator({ database_id, indicator_id }: IndicatorKey): Promise<IndicatorDetail> {
  return serve("data", "getIndicator", () => apiFetch(`/indicators/${seg(database_id)}/${seg(indicator_id)}`, { limitMs: LONG_CALL_MS }));
}

/** L4: the years with values, per economy. OPEN (Q-D4): may be folded into D1's `coverage`. */
export async function getCoverage({ database_id, indicator_id }: IndicatorKey, economies: string[]): Promise<Coverage[]> {
  const result = await serve("data", "getCoverage", () =>
    apiFetch<{ coverage: Coverage[] }>(`/indicators/${seg(database_id)}/${seg(indicator_id)}/coverage`, {
      limitMs: LONG_CALL_MS,
      query: { economies: economies.join(",") },
    })
  );
  return result.coverage;
}
