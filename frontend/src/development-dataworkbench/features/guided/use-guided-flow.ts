import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/router";

import { formatUsd, widgetCostUsd } from "@/development-dataworkbench/domain/cost";
import { computeLayout } from "@/development-dataworkbench/domain/layout";
import { arrangementCount, getArrangement } from "@/development-dataworkbench/domain/page-layout";
import type { PageTemplateId } from "@/development-dataworkbench/domain/page-template";
import { suggestTemplates } from "@/development-dataworkbench/domain/report-plan";
import {
  PERIOD_YEARS,
  PERSONAS,
  SOURCES,
  fieldLabelFor,
  formatEconomies,
  formatIndicators,
  formatPeriod,
  parseEconomies,
  parseIndicators,
  type RequestFields,
} from "@/development-dataworkbench/domain/request";
import { economiesIn, indicatorsIn, periodIn } from "@/development-dataworkbench/domain/economies-in-text";
import { INDICATOR_NAMES, suggestIndicators } from "@/development-dataworkbench/domain/indicators";
import { economyNames } from "@/development-dataworkbench/domain/tile-map";
import { LIVE } from "@/development-dataworkbench/live/mode";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { createPlannedPages } from "@/development-dataworkbench/registries/proposal-registry";
import { parkOpenReport } from "@/development-dataworkbench/state/reports-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

import type { GuidedStepState } from "./GuidedProgress";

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
  const freeform = useRequestStore((state) => state.freeform);
  const setFreeform = useRequestStore((state) => state.setFreeform);
  // With Freeform there are no pages, so no page layout to choose: the template step is the last.
  const steps: readonly GuidedStep[] = freeform ? GUIDED_STEPS.filter((id) => id !== "layout") : GUIDED_STEPS;
  const total = steps.length;
  // The suggestions follow the answers until the person changes the pages.
  const suggestedTemplates = useMemo(() => suggestTemplates(values), [values]);
  const templates = customTemplates ?? suggestedTemplates;
  const router = useRouter();
  const [localIndex, setLocalIndex] = useState(0);
  const asked = GUIDED_STEPS.findIndex((id) => id === router.query.step);
  // A link to a later step with no request yet starts at the first one.
  const index = Math.min(
    total - 1,
    variant === "embedded" ? localIndex : values.request.trim() === "" ? 0 : Math.max(0, asked)
  );
  const goToIndex = useCallback(
    (to: number) => {
      if (variant === "embedded") setLocalIndex(to);
      else void router.push({ pathname: ROUTES.guided, query: { step: GUIDED_STEPS[to] } }, undefined, { shallow: true });
    },
    [variant, router]
  );
  // True once Back or Continue was used, so an embedded flow moves focus only after that.
  const [moved, setMoved] = useState(false);
  const [error, setError] = useState<"request" | "sources" | "template" | "indicators" | null>(null);
  // True from Build the report until the workspace opens, so the button shows that it is working.
  const [building, setBuilding] = useState(false);

  const step: GuidedStep = GUIDED_STEPS[index] ?? "report";

  // The furthest step reached, so a step stays done while the person is back at an earlier one.
  const [furthest, setFurthest] = useState(index);
  if (index > furthest) setFurthest(index);

  // The required answers still missing, by the step that asks for them.
  const missing: Partial<Record<GuidedStep, string>> = {
    ...(values.request.trim() === "" && { report: messages.guidedFlow.needed.request }),
    // With the API on, the API plans the widgets from the indicators, so one is needed.
    ...(LIVE && parseIndicators(values.indicators).length === 0 && { scope: messages.guidedFlow.needed.indicators }),
    ...((values.sources ?? []).length === 0 && { sources: messages.guidedFlow.needed.sources }),
    ...(templates.length === 0 && !freeform && { template: messages.guidedFlow.needed.template }),
  };
  const suggestedIndicators = useMemo(() => suggestIndicators(values.request, ""), [values.request]);
  const answers: Record<GuidedStep, string> = {
    report: values.request.trim(),
    reader: [fieldLabelFor(PERSONAS, values.personaId), values.audience.trim(), values.toneLength].filter(Boolean).join(" · "),
    scope: [values.economies, values.period, values.indicators].filter(Boolean).join(" · "),
    sources: SOURCES.filter((source) => (values.sources ?? []).includes(source.id)).map((source) => source.label).join(", "),
    template: freeform
      ? messages.guidedFlow.freeformTitle
      : templates.map((id) => messages.pageTemplate.names[id]).join(", "),
    layout: messages.guidedFlow.perPageTitle(arrangementCount(getArrangement(layout))),
  };
  const stepStates: GuidedStepState[] = steps.map((id, at) => ({
    id,
    name: messages.guidedFlow.stepNames[GUIDED_STEPS.indexOf(id)],
    state: at === index ? "current" : at < furthest && !missing[id] ? "done" : "todo",
    open: at <= furthest && steps.slice(0, at).every((before) => !missing[before]),
    answer: at <= furthest ? answers[id] : "",
  }));

  // The economies the request names (owner request 2026-12-14): chosen for the person when they leave
  // step 1. Ones found in an earlier version of the request and no longer named are taken out again;
  // ones the person chose themselves stay.
  // The period the request names is filled in the same way, unless the person set another one.
  const [foundEconomies, setFoundEconomies] = useState<string[]>([]);
  const [foundPeriod, setFoundPeriod] = useState<string | null>(null);
  const [foundIndicators, setFoundIndicators] = useState<string[]>([]);
  const chooseFoundEconomies = useCallback(() => {
    const found = economiesIn(values.request, economyNames());
    const kept = parseEconomies(values.economies).filter((name) => !foundEconomies.includes(name) || found.includes(name));
    setField("economies", formatEconomies([...kept, ...found.filter((name) => !kept.includes(name))]));
    setFoundEconomies(found);
    const named = indicatorsIn(values.request, INDICATOR_NAMES);
    const keptIndicators = parseIndicators(values.indicators).filter(
      (name) => !foundIndicators.includes(name) || named.includes(name)
    );
    setField("indicators", formatIndicators([...keptIndicators, ...named.filter((name) => !keptIndicators.includes(name))]));
    setFoundIndicators(named);
    const period = periodIn(values.request, PERIOD_YEARS);
    if (period && (values.period.trim() === "" || values.period === foundPeriod)) {
      const text = formatPeriod(period.from, period.to);
      setField("period", text);
      setFoundPeriod(text);
    }
  }, [values.request, values.economies, values.period, values.indicators, foundEconomies, foundPeriod, foundIndicators, setField]);

  const onChange = useCallback(
    <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => {
      setField(key, value);
      if (key === "request" && typeof value === "string" && value.trim() !== "") setError(null);
      if (key === "sources" && Array.isArray(value) && value.length > 0) setError(null);
      if (key === "indicators" && typeof value === "string" && value.trim() !== "") setError(null);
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
    if (step === "scope" && LIVE && parseIndicators(values.indicators).length === 0) {
      setError("indicators");
      return false;
    }
    if (step === "sources" && (values.sources ?? []).length === 0) {
      setError("sources");
      return false;
    }
    if (step === "template" && templates.length === 0 && !freeform) {
      setError("template");
      return false;
    }
    setError(null);
    setMoved(true);
    if (step === "report") chooseFoundEconomies();
    if (index < total - 1) {
      goToIndex(index + 1);
      return true;
    }
    // The report that was open is kept beside it (owner request 2026-12-12: several reports).
    parkOpenReport();
    // The canvas opens in the mode chosen: freeform, or the report's pages.
    useViewStore.getState().setLayoutMode(freeform ? "freeform" : "multi");
    startReport(values, freeform ? { templates: [], layout, freeform: true } : { templates, layout });
    setBuilding(true);
    // Back to the button if the page change fails or is cancelled.
    router.push(ROUTES.workspace).then(
      (moved) => {
        if (!moved) setBuilding(false);
      },
      () => setBuilding(false)
    );
    return true;
  }, [index, step, total, values, templates, layout, freeform, startReport, router, building, goToIndex, chooseFoundEconomies]);

  const back = useCallback(() => {
    setError(null);
    setMoved(true);
    // Before the first question is the choice of how to start.
    if (index === 0) void router.push(ROUTES.start);
    else goToIndex(index - 1);
  }, [index, goToIndex, router]);

  /** A step of the progress card, from 1. */
  const goTo = useCallback(
    (step: number) => {
      setError(null);
      setMoved(true);
      if (GUIDED_STEPS[index] === "report" && step - 1 !== index) chooseFoundEconomies();
      goToIndex(step - 1);
    },
    [goToIndex, index, chooseFoundEconomies]
  );

  const toggleTemplate = useCallback(
    (id: PageTemplateId) => {
      // From Freeform, a template is a fresh choice of pages, starting with that one.
      if (freeform) {
        setFreeform(false);
        setTemplates([id]);
      } else setTemplates(templates.includes(id) ? templates.filter((t) => t !== id) : [...templates, id]);
      setError(null);
    },
    [templates, setTemplates, freeform, setFreeform]
  );
  const toggleFreeform = useCallback(() => {
    setFreeform(!freeform);
    setError(null);
  }, [freeform, setFreeform]);

  // What Build the report will make, worked out from the same pages the canvas will get: a vertical
  // report whose pages are filled in turn, so the pages are counted, not assumed.
  const summary = useMemo(() => {
    if (step !== "layout") return "";
    if (LIVE) return messages.guidedFlow.summaryLive(messages.layout.pages(templates.length));
    const widgets = createPlannedPages(templates, layout, values);
    const { pageCount } = computeLayout(widgets, "multi", { orientation: "portrait" });
    return messages.guidedFlow.summary(
      messages.layout.pages(pageCount),
      messages.layout.widgets(widgets.length),
      formatUsd(widgets.reduce((sum, w) => sum + widgetCostUsd(w.content.kind), 0))
    );
  }, [step, templates, layout, values]);

  return {
    pages: { templates, suggestedTemplates, toggleTemplate, layout, setLayout, summary, freeform, toggleFreeform },
    stepStates, missing: steps.flatMap((id) => missing[id] ?? []), suggestedIndicators,
    step, index, total, values, onChange, next, back, goTo, error, moved, building, foundEconomies, foundIndicators };
}
