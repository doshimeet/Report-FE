import { useEffect, useMemo, useState } from "react";

import { parseEconomies, type RequestFields } from "@/development-dataworkbench/domain/request";
import { mergeSuggestions, suggestByRules, suggestionId, type WidgetSuggestion } from "@/development-dataworkbench/domain/widget-suggestions";
import { suggestionTitle } from "@/development-dataworkbench/features/widget-builder/names";
import { LIVE } from "@/development-dataworkbench/live/mode";
import { suggestWithModel } from "@/development-dataworkbench/live/suggest-widgets";

import type { DataState } from "./use-data-check";

/** The longest wait for the model, in milliseconds. The rules suggest after it. PROPOSED (R-35). */
const LONGEST = 28_000;

/**
 * The widgets suggested for the request (owner request 2026-12-23). Once every indicator has answered, the AI model
 * is asked for them, mostly while the person is still at the step before. While it thinks nothing is listed, so the
 * list does not change under the pointer. Where it cannot answer, the rules suggest from the data alone.
 */
export function useSuggestions(fields: RequestFields, check: DataState): { suggestions: WidgetSuggestion[]; thinking: boolean } {
  const { request, audience, economies, period, toneLength } = fields;
  const settled = check.status === "on" && check.data.length > 0 && check.data.every((one) => one.status !== "loading");
  const ask = LIVE && settled && check.data.some((one) => one.status === "ready" && one.shape.values > 0);
  const shapes = JSON.stringify(check.data.map((one) => (one.status === "ready" ? one.shape : one.indicator)));
  const key = ask ? JSON.stringify([request, audience, economies, period, shapes]) : null;
  const [answer, setAnswer] = useState<{ key: string; made: WidgetSuggestion[] | null } | null>(null);
  const known = key !== null && answer?.key === key;
  useEffect(() => {
    if (key === null || known) return;
    const stop = new AbortController();
    const show = (made: WidgetSuggestion[] | null) => {
      if (!stop.signal.aborted) setAnswer({ key, made });
    };
    suggestWithModel(fields, check.data, AbortSignal.any([stop.signal, AbortSignal.timeout(LONGEST)])).then(show, () => show(null));
    return () => stop.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key holds every answer that is sent
  }, [key, known]);
  const thinking = key !== null && !known;
  const suggestions = useMemo(() => {
    if (thinking || check.status === "off") return [];
    const [from, to = from] = (period.match(/\d{4}/g) ?? []).map(Number);
    const rules = suggestByRules(check.data, toneLength, { economies: parseEconomies(economies).length, years: Math.abs(to - from) + 1 }).map(
      ({ theme, purpose, indicators, elements }): WidgetSuggestion => ({ theme, widget: { id: suggestionId(elements), title: suggestionTitle(purpose, indicators), elements } })
    );
    return mergeSuggestions(known ? answer.made : null, rules);
  }, [thinking, check, period, toneLength, economies, known, answer]);
  return { suggestions, thinking };
}
