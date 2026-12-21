import { useCallback, useEffect, useState } from "react";

import type { IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import { EMPTY_REQUEST, parseIndicators, type RequestFields } from "@/development-dataworkbench/domain/request";
import { reasonOf } from "@/development-dataworkbench/live/backend";
import { loadData } from "@/development-dataworkbench/live/data-check";
import { messages } from "@/development-dataworkbench/platform/messages";

/** The data of the request, one entry for each indicator. "off": the answers it needs are not all there. */
export interface DataState {
  status: "off" | "on";
  data: IndicatorData[];
}

/** The longest wait for an answer, in milliseconds. PROPOSED (R-35). */
const LONGEST = 60_000;

const NONE: IndicatorData[] = [];
const waitingFor = (indicators: string) => parseIndicators(indicators).map((indicator): IndicatorData => ({ indicator, status: "loading" }));
const settle = (data: IndicatorData[], as: { status: "skipped" } | { status: "failed"; reason: string }) =>
  data.map((one): IndicatorData => (one.status === "loading" ? { indicator: one.indicator, ...as } : one));

/**
 * Fetches the values of the request as soon as its answers are all there. Each indicator arrives on its
 * own. What arrived is kept until the economies, the years or the indicators change; a change stops the
 * calls that run. The reader's answers change no value, so they fetch nothing again.
 */
export function useDataCheck(fields: RequestFields, ready: boolean): { state: DataState; again: () => void; skip: () => void } {
  const { economies, indicators, period, reportTypeId, sources } = fields;
  const key = ready ? JSON.stringify({ ...EMPTY_REQUEST, economies, indicators, period, reportTypeId, sources }) : null;
  const [answer, setAnswer] = useState<{ key: string; data: IndicatorData[]; over: boolean } | null>(null);
  const held = key !== null && answer?.key === key ? answer : null;
  const over = held?.over === true;
  useEffect(() => {
    if (key === null || over) return;
    const stop = new AbortController();
    const asked = JSON.parse(key) as RequestFields;
    let last = waitingFor(asked.indicators);
    const show = (data: IndicatorData[], ends = false) => {
      if (stop.signal.aborted) return;
      last = data;
      setAnswer({ key, data, over: ends });
    };
    const timer = setTimeout(() => show(settle(last, { status: "failed", reason: messages.widgetBuilder.data.slow }), true), LONGEST);
    loadData(asked, show, stop.signal).then(
      () => show(last, true),
      (error: unknown) => show(settle(last, { status: "failed", reason: reasonOf(error) }), true)
    );
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [key, over]);
  const again = useCallback(() => setAnswer(null), []);
  const skip = useCallback(() => setAnswer((now) => now && { ...now, data: settle(now.data, { status: "skipped" }), over: true }), []);
  return {
    state: { status: key === null ? "off" : "on", data: key === null ? NONE : (held?.data ?? waitingFor(indicators)) },
    again,
    skip,
  };
}
