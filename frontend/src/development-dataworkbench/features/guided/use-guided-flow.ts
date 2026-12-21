import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";

import { formatUsd, widgetCostUsd } from "@/development-dataworkbench/domain/cost";
import { computeLayout } from "@/development-dataworkbench/domain/layout";
import { arrangementCount, getArrangement, type PageArrangementId } from "@/development-dataworkbench/domain/page-layout";
import { suggestFromData } from "@/development-dataworkbench/domain/data-shape";
import { kindsOf, structureProblem, suggestStructures, type WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";
import type { PageTemplateId } from "@/development-dataworkbench/domain/page-template";
import { suggestTemplates } from "@/development-dataworkbench/domain/report-plan";
import {
  EMPTY_REQUEST,
  LAST_YEAR,
  PERIOD_YEARS,
  PERSONAS,
  SOURCES,
  fieldLabelFor,
  formatEconomies,
  formatIndicators,
  formatMonths,
  formatPeriod,
  formatToneLength,
  parseEconomies,
  parseToneLength,
  parseIndicators,
  type RequestFields,
} from "@/development-dataworkbench/domain/request";
import { economiesIn, indicatorsIn, periodIn } from "@/development-dataworkbench/domain/economies-in-text";
import {
  audienceIn,
  personaIn,
  recentPeriodIn,
  regionsIn,
  reportTypeIn,
  toneLengthIn,
} from "@/development-dataworkbench/domain/request-details";
import { INDICATOR_NAMES, suggestIndicators } from "@/development-dataworkbench/domain/indicators";
import { economyNames } from "@/development-dataworkbench/domain/tile-map";
import { LIVE } from "@/development-dataworkbench/live/mode";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { createPlannedPages } from "@/development-dataworkbench/registries/proposal-registry";
import { useCorrection, type TypedField } from "./use-correction";
import { parkOpenReport } from "@/development-dataworkbench/state/reports-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useSavedWidgets } from "@/development-dataworkbench/state/saved-widgets-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

import { useDataCheck } from "./use-data-check";
import type { GuidedStepState } from "./GuidedProgress";

export type GuidedStep = "report" | "reader" | "scope" | "sources" | "template" | "widgets" | "layout";
// With the API on, the person builds the report's widgets where the page templates were (owner request
// 2026-12-20). Only the API makes a widget of several elements, so the sample mode keeps the templates.
export const GUIDED_STEPS: readonly GuidedStep[] = ["report", "reader", "scope", "sources", LIVE ? "widgets" : "template", "layout"];

// The guided report's state (R-27: the flow's steps stay presentational). The answers go into
// the request store apart from the open report, which they never change.
// The last two steps ask for the widgets (or the page templates) and then the page layout (2026-12-12),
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
  const chosenStructures = useRequestStore((state) => state.structures);
  const setStructures = useRequestStore((state) => state.setStructures);
  const saved = useSavedWidgets((state) => state.saved);
  const saveWidget = useSavedWidgets((state) => state.save);
  // Freeform in place of templates has no pages, so no page layout to choose: the template step is the
  // last. With widgets, Freeform is one of the layouts.
  const steps: readonly GuidedStep[] = freeform && !LIVE ? GUIDED_STEPS.filter((id) => id !== "layout") : GUIDED_STEPS;
  const total = steps.length;
  // The suggestions follow the answers until the person changes the pages.
  const suggestedTemplates = useMemo(() => suggestTemplates(values), [values]);
  const templates = customTemplates ?? suggestedTemplates;
  const indicators = useMemo(() => parseIndicators(values.indicators), [values.indicators]);
  const router = useRouter();
  const [localIndex, setLocalIndex] = useState(0);
  const asked = GUIDED_STEPS.findIndex((id) => id === router.query.step);
  // A link to a later step with no request yet starts at the first one.
  const index = Math.min(
    total - 1,
    variant === "embedded" ? localIndex : values.request.trim() === "" ? 0 : Math.max(0, asked)
  );
  // The API is asked how much data the request gets while the person is still at the sources, the last
  // answer it needs, so the widgets that fit the data are there when their step opens (owner request
  // 2026-12-20). Where it cannot say, the widgets are suggested from the answers alone.
  const askData =
    LIVE &&
    index >= GUIDED_STEPS.indexOf("sources") &&
    indicators.length > 0 &&
    values.economies.trim() !== "" &&
    values.period.trim() !== "" &&
    (values.sources ?? []).length > 0;
  const { state: dataCheck, again: checkAgain, skip: skipCheck } = useDataCheck(values, askData);
  // What the person added to the report. An element whose indicator is no longer in the request goes with it,
  // and so does a widget left with none. One that was just started is empty, and stays.
  const structures = useMemo(
    () =>
      (chosenStructures ?? []).flatMap((widget) => {
        const elements = widget.elements.filter(({ indicator }) => indicator === null || indicators.includes(indicator));
        if (elements.length === widget.elements.length) return [widget];
        return elements.length === 0 ? [] : [{ ...widget, elements }];
      }),
    [chosenStructures, indicators]
  );
  // What is suggested, to be added or not. It grows as the data arrives.
  const suggestions = useMemo(() => {
    if (dataCheck.status === "off") return suggestStructures(values);
    const [from, to = from] = (values.period.match(/\d{4}/g) ?? []).map(Number);
    return suggestFromData(dataCheck.data, values.toneLength, {
      economies: parseEconomies(values.economies).length,
      years: Math.abs(to - from) + 1,
    });
  }, [dataCheck, values]);
  const structuresReady = structures.length > 0 && structures.every((widget) => structureProblem(kindsOf(widget)) === null);
  const goToIndex = useCallback(
    (to: number) => {
      if (variant === "embedded") setLocalIndex(to);
      else void router.push({ pathname: ROUTES.guided, query: { step: GUIDED_STEPS[to] } }, undefined, { shallow: true });
    },
    [variant, router]
  );
  // True once Back or Continue was used, so an embedded flow moves focus only after that.
  const [moved, setMoved] = useState(false);
  const [error, setError] = useState<"request" | "role" | "sources" | "template" | "widgets" | "indicators" | null>(null);
  // True from Build the report until the workspace opens, so the button shows that it is working.
  const [building, setBuilding] = useState(false);

  const step: GuidedStep = GUIDED_STEPS[index] ?? "report";

  // The furthest step reached, so a step stays done while the person is back at an earlier one.
  const [furthest, setFurthest] = useState(index);
  if (index > furthest) setFurthest(index);

  const customRole = values.personaId === "custom";
  const { corrections, checking, needed, correct, undo: undoCorrection, forget } = useCorrection();
  // The required answers still missing, by the step that asks for them.
  const missing: Partial<Record<GuidedStep, string>> = {
    ...(values.request.trim() === "" && { report: messages.guidedFlow.needed.request }),
    ...(customRole && !values.role?.trim() && { reader: messages.guidedFlow.needed.role }),
    // With the API on, the API plans the widgets from the indicators, so one is needed.
    ...(LIVE && parseIndicators(values.indicators).length === 0 && { scope: messages.guidedFlow.needed.indicators }),
    ...((values.sources ?? []).length === 0 && { sources: messages.guidedFlow.needed.sources }),
    ...(LIVE && !structuresReady && { widgets: messages.guidedFlow.needed.widgets }),
    ...(!LIVE && templates.length === 0 && !freeform && { template: messages.guidedFlow.needed.template }),
  };
  const suggestedIndicators = useMemo(() => suggestIndicators(values.request, ""), [values.request]);
  const answers: Record<GuidedStep, string> = {
    report: values.request.trim(),
    reader: [(customRole && values.role?.trim()) || fieldLabelFor(PERSONAS, values.personaId), values.audience.trim(), values.toneLength].filter(Boolean).join(" · "),
    scope: [values.economies, values.period, values.indicators].filter(Boolean).join(" · "),
    sources: SOURCES.filter((source) => (values.sources ?? []).includes(source.id)).map((source) => source.label).join(", "),
    template: freeform
      ? messages.guidedFlow.freeformTitle
      : templates.map((id) => messages.pageTemplate.names[id]).join(", "),
    widgets: structures.length > 0 ? messages.layout.widgets(structures.length) : "",
    layout:
      LIVE && freeform
        ? messages.guidedFlow.freeformTitle
        : messages.guidedFlow.perPageTitle(arrangementCount(getArrangement(layout))),
  };
  const stepStates: GuidedStepState[] = steps.map((id, at) => ({
    id,
    name: messages.guidedFlow.stepNames[id],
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
  // The other details the request gives (owner request 2026-12-20): the report type as the person
  // types, the reader's fields when they leave step 1. Each is filled only while the person has not set
  // it themselves: it still holds the empty answer, or what an earlier version of the request gave.
  const [found, setFound] = useState<{ type?: string; persona?: string; audience?: string; toneLength?: string }>({});
  const [typeByHand, setTypeByHand] = useState(false);
  const regions = useMemo(() => regionsIn(values.request, economyNames()), [values.request]);
  const foundType = useMemo(
    () => reportTypeIn(values.request, economiesIn(values.request, economyNames()).length, regions.length),
    [values.request, regions]
  );
  const free = (key: "persona" | "audience" | "toneLength", now: string, empty: string) => now === empty || now === found[key];
  // The request is read from the store: a correction has just changed it.
  const chooseFoundEconomies = useCallback(() => {
    const { request } = useRequestStore.getState().answers;
    const regions = regionsIn(request, economyNames());
    const regionEconomies = regions.flatMap((region) => region.economies);
    const named = economiesIn(request, economyNames());
    const found = [...named, ...regionEconomies.filter((name) => !named.includes(name))];
    const kept = parseEconomies(values.economies).filter((name) => !foundEconomies.includes(name) || found.includes(name));
    setField("economies", formatEconomies([...kept, ...found.filter((name) => !kept.includes(name))]));
    setFoundEconomies(found);
    const namedIndicators = indicatorsIn(request, INDICATOR_NAMES);
    const keptIndicators = parseIndicators(values.indicators).filter(
      (name) => !foundIndicators.includes(name) || namedIndicators.includes(name)
    );
    setField(
      "indicators",
      formatIndicators([...keptIndicators, ...namedIndicators.filter((name) => !keptIndicators.includes(name))])
    );
    setFoundIndicators(namedIndicators);
    const period: { from: number; to: number; fromMonth?: number; toMonth?: number } | null = periodIn(request, PERIOD_YEARS) ?? recentPeriodIn(request, LAST_YEAR);
    if (period && (values.period.trim() === "" || values.period === foundPeriod)) {
      const text = period.fromMonth && period.toMonth
        ? formatMonths({ ...period, fromMonth: period.fromMonth, toMonth: period.toMonth })
        : formatPeriod(period.from, period.to);
      setField("period", text);
      setFoundPeriod(text);
    }
    // The reader: role, audience, tone and length.
    const persona = personaIn(request);
    const audience = audienceIn(request);
    const said = toneLengthIn(request);
    const toneLength = said.tone || said.length ? formatToneLength(said.tone || parseToneLength(values.toneLength).tone, said.length || parseToneLength(values.toneLength).length) : null;
    if (persona && free("persona", values.personaId, EMPTY_REQUEST.personaId)) setField("personaId", persona);
    if (audience && free("audience", values.audience, "")) setField("audience", audience);
    if (toneLength && free("toneLength", values.toneLength, "")) setField("toneLength", toneLength);
    setFound((before) => ({
      ...before,
      persona: persona ?? before.persona,
      audience: audience ?? before.audience,
      toneLength: toneLength ?? before.toneLength,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- free reads found, which is in the list
  }, [values.economies, values.period, values.indicators, values.personaId, values.audience, values.toneLength, foundEconomies, foundPeriod, foundIndicators, found, setField]);

  // The newest one: the answers may have changed while the spelling was read.
  const chooseFound = useRef(chooseFoundEconomies);
  useEffect(() => {
    chooseFound.current = chooseFoundEconomies;
  }, [chooseFoundEconomies]);

  const onChange = useCallback(
    <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => {
      setField(key, value);
      forget(key);
      if (key === "role" || key === "personaId") setError(null);
      if (key === "reportTypeId") setTypeByHand(true);
      if (key === "request" && typeof value === "string" && value.trim() !== "") setError(null);
      if (key === "sources" && Array.isArray(value) && value.length > 0) setError(null);
      if (key === "indicators" && typeof value === "string" && value.trim() !== "") setError(null);
    },
    [setField, forget]
  );

  // The report type follows the request as it is typed, until the person picks one.
  useEffect(() => {
    if (!typeByHand && foundType && foundType !== values.reportTypeId) setField("reportTypeId", foundType);
  }, [foundType, typeByHand, values.reportTypeId, setField]);

  /** Goes to a step once what was typed in this one is read: the spelling first, then what the request names. */
  const leave = useCallback(
    async (to: number) => {
      const typed: readonly TypedField[] = step === "report" ? ["request"] : step === "reader" ? (customRole ? ["role", "audience"] : ["audience"]) : [];
      if (needed(typed)) await correct(typed);
      if (step === "report") chooseFound.current();
      goToIndex(to);
    },
    [step, customRole, needed, correct, goToIndex]
  );

  /** Checks the step's one required answer; the caller moves focus to the field on false. */
  const next = useCallback((): boolean => {
    if (building || checking) return true;
    if (step === "report" && values.request.trim() === "") {
      setError("request");
      return false;
    }
    if (step === "reader" && customRole && !values.role?.trim()) {
      setError("role");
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
    if (step === "widgets" && !structuresReady) {
      setError("widgets");
      return false;
    }
    setError(null);
    setMoved(true);
    if (index < total - 1) {
      void leave(index + 1);
      return true;
    }
    // The last step can be opened with a widget that is not finished.
    if (LIVE && !structuresReady) {
      goToIndex(GUIDED_STEPS.indexOf("widgets"));
      setError("widgets");
      return false;
    }
    // The report that was open is kept beside it (owner request 2026-12-12: several reports).
    parkOpenReport();
    // The canvas opens in the mode chosen: freeform, or the report's pages.
    useViewStore.getState().setLayoutMode(freeform ? "freeform" : "multi");
    if (LIVE) startReport(values, { templates: [], widgets: structures, layout, freeform });
    else startReport(values, freeform ? { templates: [], layout, freeform: true } : { templates, layout });
    setBuilding(true);
    // Back to the button if the page change fails or is cancelled.
    // The chat of the new report is open beside it, so changes can be asked for there (owner request 2026-12-21).
    useViewStore.setState({ depthMenuCollapsed: false });
    router.push(LIVE ? { pathname: ROUTES.workspace, query: { chat: "open" } } : ROUTES.workspace).then(
      (moved) => {
        if (!moved) setBuilding(false);
      },
      () => setBuilding(false)
    );
    return true;
  }, [index, step, total, values, templates, structures, structuresReady, layout, freeform, startReport, router, building, checking, customRole, leave, goToIndex]);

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
      if (step - 1 > index) void leave(step - 1);
      else {
        if (GUIDED_STEPS[index] === "report" && step - 1 !== index) chooseFoundEconomies();
        goToIndex(step - 1);
      }
    },
    [goToIndex, index, chooseFoundEconomies, leave]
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
    if (LIVE) {
      const count = messages.layout.widgets(structures.length);
      if (freeform) return messages.guidedFlow.summaryFreeform(count);
      const perPage = arrangementCount(getArrangement(layout));
      return messages.guidedFlow.summaryLive(messages.layout.pages(Math.ceil(structures.length / perPage)), count);
    }
    const widgets = createPlannedPages(templates, layout, values);
    const { pageCount } = computeLayout(widgets, "multi", { orientation: "portrait" });
    return messages.guidedFlow.summary(
      messages.layout.pages(pageCount),
      messages.layout.widgets(widgets.length),
      formatUsd(widgets.reduce((sum, w) => sum + widgetCostUsd(w.content.kind), 0))
    );
  }, [step, templates, structures, freeform, layout, values]);

  const changeStructures = useCallback(
    (next: WidgetStructure[]) => {
      setStructures(next);
      setError(null);
    },
    [setStructures]
  );
  // A size or an arrangement is a choice of pages, so it ends Freeform.
  const chooseLayout = useCallback(
    (next: PageArrangementId) => {
      setLayout(next);
      if (LIVE) setFreeform(false);
    },
    [setLayout, setFreeform]
  );

  return {
    widgets: { structures, changeStructures, suggestions, dataCheck, checkAgain, skipCheck, indicators, saved, saveWidget },
    pages: { templates, suggestedTemplates, toggleTemplate, layout, setLayout: chooseLayout, summary, freeform, toggleFreeform },
    stepStates,
    missing: steps.flatMap((id) => missing[id] ?? []),
    suggestedIndicators,
    step, index, total, values, onChange, next, back, goTo, error, moved, building, foundEconomies, foundIndicators,
    corrections, undoCorrection, checking,
    foundType: typeByHand ? null : foundType, foundRegions: regions.map((region) => region.region) };
}
