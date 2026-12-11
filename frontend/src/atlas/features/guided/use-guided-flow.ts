import { useCallback, useState } from "react";
import { useRouter } from "next/router";

import { parseEconomies, parsePeriod, type RequestFields } from "@/atlas/domain/request";
import { LIVE, createReport, useLive } from "@/atlas/live/backend";
import { messages } from "@/atlas/platform/messages";
import { ROUTES } from "@/atlas/platform/routes";
import { useRequestStore } from "@/atlas/state/request-store";

export const GUIDED_STEPS = ["report", "reader", "scope", "sources"] as const;
export type GuidedStep = (typeof GUIDED_STEPS)[number];

// The guided report's state (R-27: the flow's steps stay presentational). The answers go straight
// into the shared request values, as the New report form's do, so either way fills in one request.
// In live mode, the API builds the outline before the canvas opens.
export function useGuidedFlow() {
  const values = useRequestStore((state) => state.fields);
  const setField = useRequestStore((state) => state.setField);
  const startFromJourney = useRequestStore((state) => state.startFromJourney);
  const router = useRouter();
  const pending = useLive((state) => LIVE && state.busy);
  const failure = useLive((state) => LIVE ? state.notice : null);
  const [scopeError, setScopeError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  // True once Back or Continue was used, so an embedded flow moves focus only after that.
  const [moved, setMoved] = useState(false);
  const [error, setError] = useState<"request" | "sources" | null>(null);

  const step: GuidedStep = GUIDED_STEPS[index] ?? "report";

  const onChange = useCallback(
    <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => {
      setField(key, value);
      setScopeError(null);
      if (key === "request" && typeof value === "string" && value.trim() !== "") setError(null);
      if (key === "sources" && Array.isArray(value) && value.length > 0) setError(null);
    },
    [setField]
  );

  /** Returns the ID of a field that needs attention. */
  const next = useCallback((): string | null => {
    if (pending) return null;
    if (step === "report" && values.request.trim() === "") {
      setError("request");
      return "guided-request";
    }
    if (step === "scope" && LIVE) {
      const count = new Set(parseEconomies(values.economies)).size;
      const minimum = values.reportTypeId === "comparative-analysis" ? 2 : 1;
      if (count < minimum) {
        setScopeError(minimum === 2 ? messages.live.twoEconomies : messages.live.noEconomies);
        return "guided-economies";
      }
      if (parsePeriod(values.period).from === null) {
        setScopeError(messages.live.periodYears);
        return "guided-period-from";
      }
      if (values.reportTypeId !== "from-scratch" && !values.indicators.trim()) {
        setScopeError(messages.live.problems["no-indicator"]);
        return "guided-indicators";
      }
    }
    if (step === "sources" && !LIVE && (values.sources ?? []).length === 0) {
      setError("sources");
      return "guided-source-data360";
    }
    setError(null);
    setScopeError(null);
    setMoved(true);
    if (index < GUIDED_STEPS.length - 1) {
      setIndex(index + 1);
      return null;
    }
    if (LIVE) {
      void createReport(values).then((made) => {
        if (!made) return;
        setField("sources", ["data360"]);
        setField("externalPublishing", false);
        useRequestStore.getState().create();
        void router.push(ROUTES.workspace);
      });
    } else {
      startFromJourney(values);
      void router.push(ROUTES.workspace);
    }
    return null;
  }, [index, pending, step, values, setField, startFromJourney, router]);

  const back = useCallback(() => {
    setError(null);
    setMoved(true);
    setScopeError(null);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  return { step, index, total: GUIDED_STEPS.length, values, onChange, next, back, error, moved, pending, failure, scopeError };
}
