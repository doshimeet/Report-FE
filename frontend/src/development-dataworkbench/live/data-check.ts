// The data check of the guided report (owner request 2026-12-20): once the request, the audience, the
// scope and the sources are known, the API says how much data there is, so the widgets suggested next
// fit it. The call is POST /requests/data-check (R6 in docs/api/data360-integration.md).

import type { DataCheck, IndicatorShape } from "@/development-dataworkbench/domain/data-shape";
import type { RequestFields } from "@/development-dataworkbench/domain/request";
import { ApiError, checkRequestData, queryData } from "@/development-dataworkbench/services";
import type { DataCheckResult, IndicatorRef, Intake } from "@/development-dataworkbench/services";

import { intakeOf } from "./backend";
import { elementKindOf } from "./designs";

const same = (a: IndicatorRef, b: IndicatorRef) => a.database === b.database && a.id === b.id;

/** The same answer from the values themselves. An API without R6 has the data call, so the sizes shown
 *  are real there too. It can go once R6 is served: it reads, and stores, every value to count them. */
async function countValues(intake: Intake, signal: AbortSignal): Promise<DataCheckResult> {
  const { series } = await queryData(
    {
      indicators: intake.indicators.map(({ database, id }) => ({ database_id: database, indicator_id: id })),
      economies: intake.economies,
      period: intake.period,
    },
    signal
  );
  return {
    indicators: intake.indicators.map((indicator) => {
      const held = series.filter((one) => one.points.length > 0 && same({ database: one.indicator.database_id, id: one.indicator.id }, indicator));
      const years = held.flatMap((one) => one.points.map((point) => point.year));
      return {
        indicator,
        values: years.length,
        economies: held.map((one) => one.economy.code),
        years: new Set(years).size,
        from: years.length > 0 ? Math.min(...years) : null,
        to: years.length > 0 ? Math.max(...years) : null,
      };
    }),
  };
}

/** How much data the source holds for a request. Throws when the API cannot say. */
export async function checkData(fields: RequestFields, signal: AbortSignal): Promise<DataCheck> {
  const { intake, byName } = await intakeOf(fields);
  signal.throwIfAborted();
  const found = await checkRequestData(intake, signal).catch((error: unknown) => {
    // Only a missing route is answered another way. Any other failure is the answer.
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) return countValues(intake, signal);
    throw error;
  });
  // Two names can mean one indicator: it is listed once, by the first of them.
  const names = [...byName];
  const nameOf = (ref: IndicatorRef) => names.find(([, one]) => same(one, ref))?.[0] ?? null;
  const shapes = found.indicators.flatMap(({ indicator, values, economies, years, from, to }): IndicatorShape[] => {
    const name = nameOf(indicator);
    return name === null ? [] : [{ indicator: name, values, economies: economies.length, years, from, to }];
  });
  return {
    shapes,
    widgets:
      found.widgets?.map((widget, at) => ({
        id: `api-${at + 1}`,
        title: widget.title ?? "",
        indicator: widget.indicator ? nameOf(widget.indicator) : null,
        elements: widget.elements.map(elementKindOf),
      })) ?? null,
  };
}
