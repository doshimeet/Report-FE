// Pure TypeScript: no React, no strings (R-28, R-23).
//
// The widgets suggested for a request (owner request 2026-12-23), in three themes: figures with their charts and
// tables, texts, and maps. The AI model chooses them when there is one (POST /requests/suggestions). These rules
// stand in where it cannot, from how much data each indicator has.

import type { IndicatorData, IndicatorShape } from "./data-shape";
import { parseToneLength } from "./request";
import { MAX_ELEMENTS, type ElementKind, type TextTopic, type WidgetPart, type WidgetStructure } from "./widget-structure";

export const SUGGESTION_THEMES = ["figures", "text", "map"] as const;
export type SuggestionTheme = (typeof SUGGESTION_THEMES)[number];

/** What a suggested widget is for, which gives it its name. */
export type SuggestionPurpose = "glance" | "trend" | "ranking" | "values" | "analysis" | "map";

export interface WidgetSuggestion {
  theme: SuggestionTheme;
  widget: WidgetStructure;
}

/** A suggestion of the rules, before it has a name in words. */
export interface NamedByPurpose {
  theme: SuggestionTheme;
  purpose: SuggestionPurpose;
  indicators: string[];
  elements: WidgetPart[];
}

// PROPOSED (R-35): how much data each widget needs before it says something the others do not.
/** Fewer years than this are a figure or bars, not a trend. */
const TREND_YEARS = 3;
/** More lines than this cannot be told apart. */
const MOST_LINES = 8;
/** Fewer economies than this say nothing on a map. */
const MAP_ECONOMIES = 4;
/** The most indicators that get a map of their own. */
const MOST_MAPS = 3;

/** The id of a suggestion is what it shows, so one that was added is known again when the list is made anew. */
export const suggestionId = (elements: readonly WidgetPart[]) =>
  `suggested:${elements.map(({ type: kind, indicator, topic }) => [kind, topic ?? "", indicator ?? ""].join("|")).join("+")}`;

const partsOf = (indicator: string, kinds: readonly ElementKind[]): WidgetPart[] => kinds.map((kind) => ({ type: kind, indicator }));

function figuresFor({ indicator, economies, years }: IndicatorShape): NamedByPurpose[] {
  const made = (purpose: SuggestionPurpose, kinds: ElementKind[]): NamedByPurpose => ({ theme: "figures", purpose, indicators: [indicator], elements: partsOf(indicator, kinds) });
  const trend = years >= TREND_YEARS;
  if (economies === 1) return [trend ? made("trend", ["stat", "line", "datatable"]) : made("values", ["stat", "datatable"])];
  if (!trend) return [made("ranking", ["bar", "datatable"])];
  return economies <= MOST_LINES ? [made("trend", ["stats", "line", "datatable"]), made("ranking", ["bar", "stats"])] : [made("ranking", ["bar", "datatable"])];
}

function topicsFor({ economies, years }: IndicatorShape): TextTopic[] {
  return ["findings", ...(years >= TREND_YEARS ? (["trend"] as const) : []), ...(economies > 1 ? (["comparison"] as const) : [])];
}

function textsFor(shapes: readonly IndicatorShape[]): NamedByPurpose[] {
  const analysis = (indicators: string[], elements: WidgetPart[]): NamedByPurpose => ({ theme: "text", purpose: "analysis", indicators, elements });
  const text = (indicator: string, topic: TextTopic): WidgetPart => ({ type: "text", indicator, topic });
  const [first] = shapes;
  if (!first) return [];
  const own = topicsFor(first).map((topic) => text(first.indicator, topic));
  return [
    ...(shapes.length > 1 ? [analysis(shapes.map((one) => one.indicator), shapes.slice(0, MAX_ELEMENTS).map((one) => text(one.indicator, "findings")))] : []),
    ...(own.length > 1 ? [analysis([first.indicator], own)] : []),
  ];
}

const mapFor = ({ indicator, economies }: IndicatorShape): NamedByPurpose => ({
  theme: "map",
  purpose: "map",
  indicators: [indicator],
  elements: partsOf(indicator, ["map", economies <= MOST_LINES ? "stats" : "bar"]),
});

/**
 * The widgets the data calls for. No data, no widget. An indicator still on its way has none yet, and one whose
 * values are not known is judged by what was `asked` for. A short report gets one widget of figures an indicator.
 */
export function suggestByRules(data: readonly IndicatorData[], toneLength: string, asked: { economies: number; years: number }): NamedByPurpose[] {
  const shapes = data.flatMap((one): IndicatorShape[] => {
    if (one.status === "loading") return [];
    const shape = one.status === "ready" ? one.shape : { indicator: one.indicator, values: asked.economies * asked.years, from: null, to: null, ...asked };
    return shape.values > 0 ? [shape] : [];
  });
  const most = parseToneLength(toneLength).length === "Short" ? 1 : 2;
  const glance: NamedByPurpose[] =
    shapes.length > 1
      ? [
          {
            theme: "figures",
            purpose: "glance",
            indicators: shapes.map((one) => one.indicator),
            elements: shapes.slice(0, MAX_ELEMENTS).map((one) => ({ type: one.economies > 1 ? "stats" : "stat", indicator: one.indicator })),
          },
        ]
      : [];
  return [
    ...glance,
    ...shapes.flatMap((shape) => figuresFor(shape).slice(0, most)),
    ...textsFor(shapes),
    ...shapes.filter((one) => one.economies >= MAP_ECONOMIES).slice(0, MOST_MAPS).map(mapFor),
  ];
}

/** What tells one suggestion from another: its charts and maps, or its elements when it has neither. */
function mainOf({ widget: { elements } }: WidgetSuggestion): string[] {
  const names = (parts: readonly WidgetPart[]) => parts.map(({ type: kind, indicator, topic }) => [kind, topic ?? "", indicator ?? ""].join("|"));
  const drawn = names(elements.filter(({ type: kind }) => !["text", "stat", "stats", "datatable"].includes(kind)));
  return drawn.length > 0 ? drawn : names(elements);
}

/**
 * The suggestions by theme: those of the model first, then those of the rules that show something the model's do
 * not, until the theme has as many as the rules give it.
 */
export function mergeSuggestions(model: readonly WidgetSuggestion[] | null, rules: readonly WidgetSuggestion[]): WidgetSuggestion[] {
  return SUGGESTION_THEMES.flatMap((theme) => {
    const chosen = (model ?? []).filter((one) => one.theme === theme);
    const usual = rules.filter((one) => one.theme === theme);
    const shown = new Set(chosen.flatMap(mainOf));
    const more = usual.filter((one) => mainOf(one).some((name) => !shown.has(name)));
    return [...chosen, ...more.slice(0, Math.max(0, usual.length - chosen.length))];
  });
}
