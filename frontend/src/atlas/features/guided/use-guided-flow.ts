import { useCallback, useState } from "react";
import { useRouter } from "next/router";

import type { RequestFields } from "@/atlas/domain/request";
import { ROUTES } from "@/atlas/platform/routes";
import { useRequestStore } from "@/atlas/state/request-store";

export const GUIDED_STEPS = ["report", "reader", "scope", "sources"] as const;
export type GuidedStep = (typeof GUIDED_STEPS)[number];

// The guided report's state (R-27: the flow's steps stay presentational). The answers go straight
// into the shared request values, as the New report form's do, so either way fills in one request.
// Finishing works as the Get started journey's last step did: the request is made, and the canvas
// loads the report's proposed pages once it opens (request-store startFromJourney).
export function useGuidedFlow() {
  const values = useRequestStore((state) => state.fields);
  const setField = useRequestStore((state) => state.setField);
  const startFromJourney = useRequestStore((state) => state.startFromJourney);
  const router = useRouter();
  const [index, setIndex] = useState(0);
  // True once Back or Continue was used, so an embedded flow moves focus only after that.
  const [moved, setMoved] = useState(false);
  const [error, setError] = useState<"request" | "sources" | null>(null);

  const step: GuidedStep = GUIDED_STEPS[index] ?? "report";

  const onChange = useCallback(
    <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => {
      setField(key, value);
      if (key === "request" && typeof value === "string" && value.trim() !== "") setError(null);
      if (key === "sources" && Array.isArray(value) && value.length > 0) setError(null);
    },
    [setField]
  );

  /** Checks the step's one required answer; the caller moves focus to the field on false. */
  const next = useCallback((): boolean => {
    if (step === "report" && values.request.trim() === "") {
      setError("request");
      return false;
    }
    if (step === "sources" && (values.sources ?? []).length === 0) {
      setError("sources");
      return false;
    }
    setError(null);
    setMoved(true);
    if (index < GUIDED_STEPS.length - 1) {
      setIndex(index + 1);
      return true;
    }
    startFromJourney(values);
    void router.push(ROUTES.workspace);
    return true;
  }, [index, step, values, startFromJourney, router]);

  const back = useCallback(() => {
    setError(null);
    setMoved(true);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  return { step, index, total: GUIDED_STEPS.length, values, onChange, next, back, error, moved };
}
