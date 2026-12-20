import { useCallback, useEffect, useState } from "react";

import type { DataCheck } from "@/development-dataworkbench/domain/data-shape";
import type { RequestFields } from "@/development-dataworkbench/domain/request";
import { reasonOf } from "@/development-dataworkbench/live/backend";
import { checkData } from "@/development-dataworkbench/live/data-check";
import { messages } from "@/development-dataworkbench/platform/messages";

/** Where the data check is. "off": the answers it needs are not all there. "skipped": the person did not wait. */
export type DataCheckState =
  | { status: "off" | "checking" | "skipped" }
  | { status: "ready"; check: DataCheck }
  | { status: "failed"; reason: string };

/** The longest wait for an answer, in milliseconds. PROPOSED (R-35). */
const LONGEST = 60_000;

/**
 * Asks how much data the request will get, as soon as its answers are all there, so the widgets can be
 * suggested from it. An answer is kept until the request changes; a change stops the call that runs.
 */
export function useDataCheck(fields: RequestFields, ready: boolean): { state: DataCheckState; again: () => void; skip: () => void } {
  const key = ready ? JSON.stringify(fields) : null;
  const [answer, setAnswer] = useState<{ key: string; state: DataCheckState } | null>(null);
  const answered = key !== null && answer?.key === key;
  useEffect(() => {
    if (key === null || answered) return;
    const stop = new AbortController();
    const settle = (state: DataCheckState) => {
      if (stop.signal.aborted) return;
      clearTimeout(timer);
      setAnswer({ key, state });
    };
    const timer = setTimeout(() => {
      settle({ status: "failed", reason: messages.widgetBuilder.data.slow });
      stop.abort();
    }, LONGEST);
    checkData(JSON.parse(key) as RequestFields, stop.signal).then(
      (check) => settle({ status: "ready", check }),
      (error: unknown) => settle({ status: "failed", reason: reasonOf(error) })
    );
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [key, answered]);
  const again = useCallback(() => setAnswer(null), []);
  const skip = useCallback(() => setAnswer(key === null ? null : { key, state: { status: "skipped" } }), [key]);
  return { state: key === null ? { status: "off" } : answered ? answer.state : { status: "checking" }, again, skip };
}
