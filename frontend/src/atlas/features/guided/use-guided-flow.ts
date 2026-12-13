import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/router";

import { formatUsd, widgetCostUsd } from "@/atlas/domain/cost";
import { computeLayout } from "@/atlas/domain/layout";
import type { PageTemplateId } from "@/atlas/domain/page-template";
import { suggestTemplates } from "@/atlas/domain/report-plan";
import type { RequestFields } from "@/atlas/domain/request";
import { messages } from "@/atlas/platform/messages";
import { ROUTES } from "@/atlas/platform/routes";
import { createPlannedPages } from "@/atlas/registries/proposal-registry";
import { parkOpenReport } from "@/atlas/state/reports-store";
import { useRequestStore } from "@/atlas/state/request-store";

export const GUIDED_STEPS = ["report", "reader", "scope", "sources", "template", "layout"] as const;
export type GuidedStep = (typeof GUIDED_STEPS)[number];

// The guided report's state (R-27: the flow's steps stay presentational). The answers go into
// the request store apart from the open report, which they never change.
// The last two steps ask for the page templates and then the page layout (owner request 2026-12-12),
// so the flow has everything the report needs: finishing makes the request, and the canvas adds the
// chosen pages and generates them as it opens (request-store startReport).
// On its own page each step is an entry of the browser's history (?step=), so the browser's Back goes
// to the step before as well (owner request 2026-12-12). On the home page the step is local.
export function useGuidedFlow(variant: "page" | "embedded") {
  const values = useRequestStore((state) => state.answers);
  const setField = useRequestStore((state) => state.setAnswer);
  const startReport = useRequestStore((state) => state.startReport);
  const customTemplates = useRequestStore((state) => state.templates);
  const setTemplates = useRequestStore((state) => state.setTemplates);
  const layout = useRequestStore((state) => state.layout);
  const setLayout = useRequestStore((state) => state.setLayout);
  // The suggestions follow the answers until the person changes the pages.
  const suggestedTemplates = useMemo(() => suggestTemplates(values), [values]);
  const templates = customTemplates ?? suggestedTemplates;
  const router = useRouter();
  const [localIndex, setLocalIndex] = useState(0);
  const asked = GUIDED_STEPS.findIndex((id) => id === router.query.step);
  // A link to a later step with no request yet starts at the first one.
  const index = variant === "embedded" ? localIndex : values.request.trim() === "" ? 0 : Math.max(0, asked);
  const goToIndex = useCallback(
    (to: number) => {
      if (variant === "embedded") setLocalIndex(to);
      else void router.push({ pathname: ROUTES.guided, query: { step: GUIDED_STEPS[to] } }, undefined, { shallow: true });
    },
    [variant, router]
  );
  // True once Back or Continue was used, so an embedded flow moves focus only after that.
  const [moved, setMoved] = useState(false);
  const [error, setError] = useState<"request" | "sources" | "template" | null>(null);
  // True from Build the report until the workspace opens, so the button shows that it is working.
  const [building, setBuilding] = useState(false);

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
    if (building) return true;
    if (step === "report" && values.request.trim() === "") {
      setError("request");
      return false;
    }
    if (step === "sources" && (values.sources ?? []).length === 0) {
      setError("sources");
      return false;
    }
    if (step === "template" && templates.length === 0) {
      setError("template");
      return false;
    }
    setError(null);
    setMoved(true);
    if (index < GUIDED_STEPS.length - 1) {
      goToIndex(index + 1);
      return true;
    }
    // The report that was open is kept beside it (owner request 2026-12-12: several reports).
    parkOpenReport();
    startReport(values, { templates, layout });
    setBuilding(true);
    // Back to the button if the page change fails or is cancelled.
    router.push(ROUTES.workspace).then(
      (moved) => {
        if (!moved) setBuilding(false);
      },
      () => setBuilding(false)
    );
    return true;
  }, [index, step, values, templates, layout, startReport, router, building, goToIndex]);

  const back = useCallback(() => {
    setError(null);
    setMoved(true);
    // Before the first question is the choice of how to start.
    if (index === 0) void router.push(ROUTES.start);
    else goToIndex(index - 1);
  }, [index, goToIndex, router]);

  /** A done step of the tracker, from 1. */
  const goTo = useCallback(
    (step: number) => {
      setError(null);
      setMoved(true);
      goToIndex(step - 1);
    },
    [goToIndex]
  );

  const toggleTemplate = useCallback(
    (id: PageTemplateId) => {
      setTemplates(templates.includes(id) ? templates.filter((t) => t !== id) : [...templates, id]);
      setError(null);
    },
    [templates, setTemplates]
  );

  // What Build the report will make, worked out from the same pages the canvas will get: a vertical
  // report whose pages are filled in turn, so the pages are counted, not assumed.
  const summary = useMemo(() => {
    if (step !== "layout") return "";
    const widgets = createPlannedPages(templates, layout, values);
    const { pageCount } = computeLayout(widgets, "multi", { orientation: "portrait" });
    return messages.guidedFlow.summary(
      messages.layout.pages(pageCount),
      messages.layout.widgets(widgets.length),
      formatUsd(widgets.reduce((sum, w) => sum + widgetCostUsd(w.content.kind), 0))
    );
  }, [step, templates, layout, values]);

  return {
    pages: { templates, suggestedTemplates, toggleTemplate, layout, setLayout, summary },
    step, index, total: GUIDED_STEPS.length, values, onChange, next, back, goTo, error, moved, building };
}
