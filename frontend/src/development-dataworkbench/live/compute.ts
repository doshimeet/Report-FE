// Calculations done by the API (owner request 2026-12-24): what is chosen under Calculate is sent with the claims of the
// values, and comes back as figures with a claim each. An API that is not updated yet does not have the route: the browser
// then calculates, as before, and says that its figures are not verified.

import { useEffect } from "react";
import { create } from "zustand";

import type { Calculation } from "@/development-dataworkbench/domain/statistics";
import { computationOf, computeQuery, keyOf, type ValueGroup } from "@/development-dataworkbench/domain/statistics";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { ApiError, computeData, type Computation, type ComputeQuery, type WidgetComputation } from "@/development-dataworkbench/services";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";

import { LIVE } from "./mode";
import { change } from "./backend";

export type ComputeAnswer =
  | { status: "loading" }
  | { status: "done"; result: Computation }
  /** It has no meaning, such as a share of percentages. */
  | { status: "refused"; reason: string }
  | { status: "failed" };

interface Answers {
  byQuery: Record<string, ComputeAnswer>;
  /** The API does not have the route. */
  absent: boolean;
}
export const useAnswers = create<Answers>()(() => ({ byQuery: {}, absent: false }));

/** Answers kept at a time. They are quick to ask for again. PROPOSED (R-35). */
const MOST = 40;
// How a result is drawn changes nothing in it.
const keyFor = (query: ComputeQuery) => JSON.stringify({ ...query, chart: null });

async function ask(query: ComputeQuery) {
  const key = keyFor(query);
  const put = (answer: ComputeAnswer) =>
    useAnswers.setState(({ byQuery }) => {
      const others = Object.entries(byQuery).filter(([one]) => one !== key);
      return { byQuery: Object.fromEntries([...others.slice(-(MOST - 1)), [key, answer]]) };
    });
  put({ status: "loading" });
  try {
    put({ status: "done", result: await computeData({ ...query, chart: null }) });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) useAnswers.setState({ absent: true });
    const reason = error instanceof ApiError && error.status === 422 ? error.problem?.reason : undefined;
    put(reason ? { status: "refused", reason } : { status: "failed" });
  }
}

/** The answer of the API to a calculation. Null when the browser has to do it: one of its own, a sample, or an older API. */
export function useComputed(groups: ValueGroup[], chosen: Calculation): { query: ComputeQuery; answer: ComputeAnswer; retry: () => void } | null {
  const query = LIVE ? computeQuery(groups, chosen) : null;
  const key = query ? keyFor(query) : "";
  const absent = useAnswers((state) => state.absent);
  const answer = useAnswers((state) => state.byQuery[key]);
  const wanted = query !== null && !absent && answer === undefined && (query.operation !== "subtract" || query.first !== query.second);
  useEffect(() => {
    if (wanted && !useAnswers.getState().byQuery[key]) void ask(JSON.parse(key) as ComputeQuery);
  }, [wanted, key]);
  if (!query || absent || (query.operation === "subtract" && query.first === query.second)) return null;
  const shown: ComputeAnswer = answer?.status === "done" ? { ...answer, result: { ...answer.result, chart: query.chart } } : (answer ?? { status: "loading" });
  return { query, answer: shown, retry: () => void ask(query) };
}

/** Has a chart or table show a result of the API, or its own figures again. It is saved like any other edit of the widget. */
export function showComputation(widget: WidgetModel, result: Computation | null) {
  const { widgetId, at } = keyOf(widget.id);
  const held = useDraftStore.getState().widgets.find((one) => one.id === widgetId);
  if (!held || !("api" in held.content)) return;
  const { api } = held.content;
  const elements = api.type === "combined" && api.content && "elements" in api.content ? api.content.elements : null;
  const elementId = elements && at !== null ? elements[at]?.id : (computationOf(widget)?.element_id ?? "");
  if (elementId === undefined) return;
  const others = (elements ? (api.computations ?? []) : []).filter((one) => one.element_id !== elementId);
  const next: WidgetComputation[] = result ? [...others, { ...result, element_id: elementId }] : others;
  if (next.length > 0 || (api.computations?.length ?? 0) > 0) change(widgetId, { computations: next });
}
