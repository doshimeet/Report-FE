// The widgets the AI model suggests for the guided report (POST /requests/suggestions, owner request 2026-12-23).

import { kindProblem, type IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import { parseEconomies, type RequestFields } from "@/development-dataworkbench/domain/request";
import type { WidgetPart } from "@/development-dataworkbench/domain/widget-structure";
import { suggestionId, type WidgetSuggestion } from "@/development-dataworkbench/domain/widget-suggestions";
import { suggestFormWidgets } from "@/development-dataworkbench/services";

import { elementKindOf } from "./designs";
import { periodOf } from "./request-change";

/** The suggestions of the model, or null when it gave none. */
export async function suggestWithModel(fields: RequestFields, data: readonly IndicatorData[], signal: AbortSignal): Promise<WidgetSuggestion[] | null> {
  const ready = data.flatMap((one) => (one.status === "ready" ? [one] : []));
  const { available, widgets } = await suggestFormWidgets(
    {
      request: fields.request,
      audience: fields.audience,
      economies: parseEconomies(fields.economies),
      period: periodOf(fields.period),
      data: ready.map(({ shape: { indicator, values, economies, years } }) => ({ indicator, values, economies, years })),
    },
    signal
  );
  if (!available) return null;
  const made = widgets.flatMap(({ theme, title, elements }): WidgetSuggestion[] => {
    const parts = elements.map(({ topic, indicator, ...element }): WidgetPart => ({ type: elementKindOf(element), indicator, ...(topic ? { topic } : {}) }));
    // Drawn only as the values allow: a share of a whole cannot be below zero.
    const fits = parts.every(({ type: kind, indicator }) => {
      const values = ready.find((one) => one.indicator === indicator)?.values;
      return values !== undefined && kindProblem(kind, values) === null;
    });
    return fits ? [{ theme, widget: { id: suggestionId(parts), title, elements: parts } }] : [];
  });
  return made.length > 0 ? made : null;
}
