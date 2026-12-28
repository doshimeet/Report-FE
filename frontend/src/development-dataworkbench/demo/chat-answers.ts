// The widgets of a chat answer (owner request 2026-12-12): the chat gathers the request, then answers
// with the data and its visuals, each ready to add to a report. SIMULATED: the same sample data the
// Generate run uses (R-37), so a figure is the same in the chat and in the report.

import { parseIndicators, type RequestFields } from "@/development-dataworkbench/domain/request";
import { sampleContentFor, sampleContext, type SampleContext } from "@/development-dataworkbench/demo/sample-generator";
import { ADD_ORIGIN, createWidgetId, type WidgetKind, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { anatomyAfterGeneration, newAnatomy } from "@/development-dataworkbench/domain/widget-anatomy";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";

// PROPOSED (R-35): what the chat shows when no visual is asked for. The first indicator gets a chart,
// its key figures and a table; each other one gets a chart.
const MAX_INDICATORS = 4;
const MAX_LINES = 4;

// The visuals a message can ask for by name.
const NAMED: readonly { pattern: RegExp; type: WidgetKind }[] = [
  { pattern: /\bmaps?\b/i, type: "map" },
  { pattern: /\btables?\b/i, type: "datatable" },
  { pattern: /\b(line (chart|graph)|trends?|over time)\b/i, type: "line" },
  { pattern: /\barea (chart|graph)\b/i, type: "area" },
  { pattern: /\b(bar|column) (chart|graph)\b/i, type: "bar" },
  { pattern: /\b(pie|share)\b/i, type: "pie" },
  { pattern: /\bscatter\b/i, type: "scatter" },
  { pattern: /\bkey figures?\b/i, type: "stats" },
];

/** The visuals a message names, or none. */
export function visualsNamed(text: string): WidgetKind[] {
  return NAMED.filter(({ pattern }) => pattern.test(text)).map(({ type: kind }) => kind);
}

export function createAnswerWidgets(fields: RequestFields, wanted: readonly WidgetKind[] = []): WidgetModel[] {
  const indicators = parseIndicators(fields.indicators).slice(0, MAX_INDICATORS);
  return indicators.flatMap((indicator, index) => {
    const context = sampleContext(fields, indicator);
    const economies = context.economies.map((economy) => economy.name);
    const chart: WidgetKind = economies.length > 1 || context.years.length === 1 ? "bar" : "line";
    const kinds = wanted.length > 0 ? wanted : index === 0 ? [chart, "stats" as const, "datatable" as const] : [chart];
    // A line shows one economy, so each economy asked for gets its own.
    const parts = kinds.flatMap((kind): { type: WidgetKind; context: SampleContext; of: string | null }[] =>
      (kind === "line" || kind === "area") && context.economies.length > 1
        ? context.economies.slice(0, MAX_LINES).map((economy) => ({ type: kind, context: { ...context, economies: [economy] }, of: economy.name }))
        : [{ type: kind, context, of: null }]
    );
    return parts.flatMap(({ type: kind, context, of }): WidgetModel[] => {
      const economies = context.economies.map((economy) => economy.name);
      const content = sampleContentFor(kind, context);
      if (!content) return [];
      const definition = getWidgetDefinition(kind);
      const base = newAnatomy({
        authorship: "generated",
        createdBy: null,
        createdAt: new Date().toISOString(),
        tags: { topics: [], economies, indicators: [indicator] },
      });
      return [
        {
          id: createWidgetId(),
          position: ADD_ORIGIN,
          ...definition.create(),
          // In the report it takes the default size of a new widget there, so the pages fill evenly.
          size: definition.defaultSize ?? "half",
          title: messages.chatPage.answer.widgetTitle(of ? `${indicator}, ${of}` : indicator, messages.kinds[kind].label),
          description: messages.charts.sampleDescription(economies, context.years),
          content,
          anatomy: anatomyAfterGeneration(base, {
            versionId: crypto.randomUUID(),
            at: new Date().toISOString(),
            tags: { topics: [], economies, indicators: [indicator] },
          }),
        },
      ];
    });
  });
}
