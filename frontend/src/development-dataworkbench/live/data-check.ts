// The data of the guided report (owner request 2026-12-20): once the request, the audience, the scope and
// the sources are known, the values of each indicator are fetched on their own (POST /data/query), all at
// once, so what the first one holds is on the screen while the others are still on their way.

import { shapeOf, type IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import { parseIndicators, type RequestFields } from "@/development-dataworkbench/domain/request";
import { queryData } from "@/development-dataworkbench/services";

import { intakeOf, reasonOf } from "./backend";

/**
 * Fetches the values of every indicator of the request. `onChange` gets all of them, in the order of the
 * request, each time one arrives. An indicator that cannot be fetched stops no other. Throws when the
 * request itself cannot be read, as with an economy that is not found.
 */
export async function loadData(fields: RequestFields, onChange: (data: IndicatorData[]) => void, signal: AbortSignal): Promise<void> {
  let data: IndicatorData[] = parseIndicators(fields.indicators).map((indicator) => ({ indicator, status: "loading", phase: "finding" }));
  onChange(data);
  const { intake, byName } = await intakeOf(fields);
  signal.throwIfAborted();
  // Two names can mean one indicator: it is listed once, by the first of them.
  const seen = new Set<string>();
  const wanted = [...byName].filter(([, ref]) => {
    const key = `${ref.database}/${ref.id}`;
    return !seen.has(key) && seen.add(key);
  });
  data = data.flatMap((one): IndicatorData[] =>
    wanted.some(([name]) => name === one.indicator) ? [{ indicator: one.indicator, status: "loading", phase: "fetching" }] : []
  );
  onChange(data);
  await Promise.all(
    wanted.map(async ([indicator, ref]) => {
      const settled = await queryData(
        { indicators: [{ database_id: ref.database, indicator_id: ref.id }], economies: intake.economies, period: intake.period },
        signal
      ).then(
        ({ series }): IndicatorData => {
          const held = series.filter((one) => one.points.length > 0);
          const values = {
            unit: held[0]?.unit ?? "",
            series: held.map(({ economy, points }) => ({
              ...economy,
              points: points
                .map(({ year, period, value }) => ({ year, value, ...(period?.includes("-") ? { period } : {}) }))
                .sort((a, b) => a.year - b.year || (a.period ?? "").localeCompare(b.period ?? "")),
            })),
          };
          return { indicator, status: "ready", shape: shapeOf(indicator, values), values };
        },
        (error: unknown): IndicatorData => ({ indicator, status: "failed", reason: reasonOf(error) })
      );
      if (signal.aborted) return;
      data = data.map((one) => (one.indicator === indicator ? settled : one));
      onChange(data);
    })
  );
}
