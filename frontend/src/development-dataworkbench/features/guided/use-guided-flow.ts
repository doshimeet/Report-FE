import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";

import { formatUsd, widgetCostUsd } from "@/development-dataworkbench/domain/cost";
import { computeLayout } from "@/development-dataworkbench/domain/layout";
import { arrangementCount, getArrangement, type PageArrangementId } from "@/development-dataworkbench/domain/page-layout";
import { hasOwnSize, structurePages, withoutOwnSize } from "@/development-dataworkbench/domain/structure-layout";
import { suggestFromData } from "@/development-dataworkbench/domain/data-shape";
import { kindsOf, structureProblem, suggestStructures, type WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";
import { hasSections, suggestedSections } from "@/development-dataworkbench/domain/report-sections";
import type { PageTemplateId } from "@/development-dataworkbench/domain/page-template";
import { suggestTemplates } from "@/development-dataworkbench/domain/report-plan";
import {
  EMPTY_REQUEST,
  LAST_YEAR,
  TONES,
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
import { AUDIENCES, readerProblem, requestProblem, scopeProblem, type FormProblem } from "@/development-dataworkbench/domain/form-rules";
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

import { changeRequest } from "@/development-dataworkbench/live/request-change";
import { useDataCheck } from "./use-data-check";
import type { ChangeResult } from "./WidgetRequest";
import type { GuidedStepState } from "./GuidedProgress";

export type GuidedStep = "report" | "reader" | "scope" | "sources" | "template" | "widgets" | "layout";
// With the API on, the person builds the report's widgets where the page templates were (owner request
// 2026-12-20). Only the API makes a widget of several elements, so the sample mode keeps the templates.
export const GUIDED_STEPS: readonly GuidedStep[] = ["report", "reader", "scope", "sources", LIVE ? "widgets" : "template", "layout"];

const NEEDED: Record<FormProblem, string> = {
  request: messages.guidedFlow.needed.request,
  requestShort: messages.guidedFlow.needed.requestFix,
  requestLong: messages.guidedFlow.needed.requestFix,
  requestTopic: messages.guidedFlow.needed.requestFix,
  role: messages.guidedFlow.needed.role,
  audience: messages.guidedFlow.needed.audience,
  toneLength: messages.guidedFlow.needed.toneLength,
  economies: messages.guidedFlow.needed.economies,
  economiesTwo: messages.guidedFlow.needed.economiesTwo,
  economiesMany: messages.guidedFlow.needed.tooMany,
  period: messages.guidedFlow.needed.period,
  indicators: messages.guidedFlow.needed.indicators,
  indicatorsMany: messages.guidedFlow.needed.tooMany,
};

/** What a request is about: the economies, regions and indicators it names, or its longer words when it names none. */
function topicOf(request: string): string {
  const named = [
    ...economiesIn(request, economyNames()),
    ...regionsIn(request, economyNames()).map(({ region }) => region),
    ...indicatorsIn(request, INDICATOR_NAMES),
  ];
  const about = named.length > 0 ? named : (request.toLowerCase().match(/\p{L}{5,}/gu) ?? []);
  return `${named.length > 0 ? "names" : "words"}|${[...new Set(about)].sort().join("|")}`;
}

/** The economies a request names, and those of the regions it names. */
function economiesNamed(request: string): string[] {
  const named = economiesIn(request, economyNames());
  const inRegions = regionsIn(request, economyNames()).flatMap((region) => region.economies);
  return [...named, ...inRegions.filter((name) => !named.includes(name))];
}

/** True when two requests are about the same thing: the same names, or, where neither has any, mostly the same words. */
function sameTopic(one: string, other: string): boolean {
  if (one === other) return true;
  const [kind, ...words] = one.split("|");
  const [otherKind, ...others] = other.split("|");
  if (kind !== "words" || otherKind !== "words") return false;
  return words.filter((word) => others.includes(word)).length * 2 > Math.max(words.length, others.length);
}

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
  const chosenSections = useRequestStore((state) => state.sections);
  const setSections = useRequestStore((state) => state.setSections);
  // They follow the economies until the person changes them: one economy has no comparison.
  const sections = useMemo(() => chosenSections ?? suggestedSections(parseEconomies(values.economies).length), [chosenSections, values.economies]);
  const editing = useRequestStore((state) => state.editing);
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
  const [error, setError] = useState<FormProblem | "sources" | "template" | "widgets" | null>(null);
  // True from Build the report until the workspace opens, so the button shows that it is working.
  const [building, setBuilding] = useState(false);

  const step: GuidedStep = GUIDED_STEPS[index] ?? "report";

  // The furthest step reached, so a step stays done while the person is back at an earlier one. A report that
  // exists has them all.
  const [reached, setFurthest] = useState(index);
  if (index > reached) setFurthest(index);
  const furthest = editing ? total - 1 : reached;

  const customRole = values.personaId === "custom";
  // An audience of the person's own words: one they are typing, or one that is not on the list.
  const [ownAudience, setOwnAudience] = useState(false);
  const customAudience = ownAudience || (values.audience !== "" && !AUDIENCES.includes(values.audience));
  /** The request the model found to be about something else, until it is changed. */
  const [refused, setRefused] = useState<string | null>(null);
  // What stands in the way at each step. The model writes from these answers, so none is left out (owner
  // request 2026-12-22). The sample mode has no model and plans without economies or indicators.
  const problems = useMemo<Partial<Record<GuidedStep, FormProblem | null>>>(
    () => ({
      report: values.request === refused ? "requestTopic" : requestProblem(values.request),
      reader: readerProblem(values),
      scope: LIVE ? scopeProblem(values) : null,
    }),
    [values, refused]
  );
  const { corrections, checking, readAs, needed, correct, undo: undoCorrection, forget } = useCorrection();
  // The required answers still missing, by the step that asks for them.
  const missing: Partial<Record<GuidedStep, string>> = {
    ...(problems.report && { report: NEEDED[problems.report] }),
    ...(problems.reader && { reader: NEEDED[problems.reader] }),
    ...(problems.scope && { scope: NEEDED[problems.scope] }),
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
  // For a report that exists, they are what its own request names.
  const held = useMemo(
    () => ({
      economies: editing ? economiesNamed(editing.request) : [],
      indicators: editing ? indicatorsIn(editing.request, INDICATOR_NAMES) : [],
    }),
    [editing]
  );
  const [economiesFound, setFoundEconomies] = useState<string[] | null>(null);
  const [foundPeriod, setFoundPeriod] = useState<string | null>(null);
  const [indicatorsFound, setFoundIndicators] = useState<string[] | null>(null);
  const foundEconomies = economiesFound ?? held.economies;
  const foundIndicators = indicatorsFound ?? held.indicators;
  // The other details the request gives (owner request 2026-12-20): the report type as the person
  // types, the reader's fields when they leave step 1. Each is filled only while the person has not set
  // it themselves: it still holds the empty answer, or what an earlier version of the request gave.
  const [found, setFound] = useState<{ type?: string; persona?: string; audience?: string; toneLength?: string }>({});
  const regions = useMemo(() => regionsIn(values.request, economyNames()), [values.request]);
  // The type the request asks for: as the AI model read these very words, else from the words themselves. A
  // topic that names no economy is a theme (owner request 2026-12-22).
  const foundType = useMemo(() => {
    if (readAs !== null && readAs.request === values.request) return readAs.type;
    return (
      reportTypeIn(values.request, economiesIn(values.request, economyNames()).length, regions.length) ??
      (requestProblem(values.request) === null ? "thematic-brief" : null)
    );
  }, [values.request, regions, readAs]);
  // A type the person picked holds for the topic they picked it for. Once the request names another topic, the
  // type follows the request again. Other words about the same topic change nothing.
  const [pickedFor, setPickedFor] = useState<string | null>(null);
  const topic = useMemo(() => topicOf(values.request), [values.request]);
  // The type of a report that exists counts as picked.
  const typeFor = useMemo(() => pickedFor ?? (editing ? topicOf(editing.request) : null), [pickedFor, editing]);
  const typeByHand = typeFor !== null && sameTopic(typeFor, topic);
  const free = (key: "persona" | "audience" | "toneLength", now: string, empty: string) => now === empty || now === found[key];
  // The request is read from the store: a correction has just changed it.
  const chooseFoundEconomies = useCallback(() => {
    const { answers, editing } = useRequestStore.getState();
    const { request } = answers;
    // The request of a report that exists was read when it was made. The choices in it stay.
    if (editing?.request === request) return;
    const found = economiesNamed(request);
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
    // The usual tone and length stand until the request or the person names others.
    const now = parseToneLength(values.toneLength);
    const toneLength = formatToneLength(said.tone || now.tone || TONES[0], said.length || now.length || "Medium");
    if (persona && free("persona", values.personaId, EMPTY_REQUEST.personaId)) setField("personaId", persona);
    if (audience && free("audience", values.audience, "")) setField("audience", audience);
    if (free("toneLength", values.toneLength, "")) setField("toneLength", toneLength);
    setFound((before) => ({
      ...before,
      persona: persona ?? before.persona,
      audience: audience ?? before.audience,
      toneLength,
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
      if (key === "reportTypeId") setPickedFor(topicOf(useRequestStore.getState().answers.request));
      // Said again at the next Continue, if it still holds.
      setError(null);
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
      const before = topicOf(useRequestStore.getState().answers.request);
      const typed: readonly TypedField[] = step === "report" ? ["request"] : step === "reader" ? [...(customRole ? (["role"] as const) : []), ...(customAudience ? (["audience"] as const) : [])] : [];
      if (needed(typed) && !(await correct(typed))) {
        const { request } = useRequestStore.getState().answers;
        // A request that names an indicator is one for data, whatever the model makes of it.
        if (indicatorsIn(request, INDICATOR_NAMES).length === 0) {
          setRefused(request);
          setError("requestTopic");
          return;
        }
      }
      // Corrected spelling is the same topic.
      const after = topicOf(useRequestStore.getState().answers.request);
      setPickedFor((held) => (held !== null && sameTopic(held, before) ? after : held));
      if (step === "report") chooseFound.current();
      goToIndex(to);
    },
    [step, customRole, customAudience, needed, correct, goToIndex]
  );

  /** Checks the step's one required answer; the caller moves focus to the field on false. */
  const next = useCallback((): boolean => {
    if (building || checking) return true;
    const problem = problems[step];
    if (problem) {
      setError(problem);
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
    // A step before can have been changed since, or the address opened this one.
    const unready = (["report", "reader", "scope"] as const).find((id) => problems[id]);
    if (unready) {
      goToIndex(GUIDED_STEPS.indexOf(unready));
      setError(problems[unready] ?? null);
      return false;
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
    if (LIVE) startReport(values, { templates: [], widgets: structures, layout, freeform, sections });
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
  }, [index, step, total, values, templates, structures, structuresReady, layout, freeform, sections, startReport, router, building, checking, problems, leave, goToIndex]);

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

  /** One of the listed audiences, or null for one of the person's own words. */
  const chooseAudience = useCallback(
    (audience: string | null) => {
      setOwnAudience(audience === null);
      onChange("audience", audience ?? "");
    },
    [onChange]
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
      const text = freeform
        ? messages.guidedFlow.summaryFreeform(count)
        : messages.guidedFlow.summaryLive(messages.layout.pages(structurePages(structures, { layout }).length), count);
      return hasSections(sections) ? messages.reportSections.withSections(text, messages.reportSections.count(sections.length - 1)) : text;
    }
    const widgets = createPlannedPages(templates, layout, values);
    const { pageCount } = computeLayout(widgets, "multi", { orientation: "portrait" });
    return messages.guidedFlow.summary(
      messages.layout.pages(pageCount),
      messages.layout.widgets(widgets.length),
      formatUsd(widgets.reduce((sum, w) => sum + widgetCostUsd(w.content.kind), 0))
    );
  }, [step, templates, structures, sections, freeform, layout, values]);

  const changeStructures = useCallback(
    (next: WidgetStructure[]) => {
      setStructures(next);
      setError(null);
    },
    [setStructures]
  );
  // A change asked for in words, and the answers before it, to go back to.
  const beforeChange = useRef<{ fields: Pick<RequestFields, "economies" | "indicators" | "period">; widgets: WidgetStructure[] } | null>(null);
  const applyChange = useCallback(
    (fields: Pick<RequestFields, "economies" | "indicators" | "period">, widgets: WidgetStructure[]) => {
      setField("economies", fields.economies);
      setField("indicators", fields.indicators);
      setField("period", fields.period);
      changeStructures(widgets);
    },
    [setField, changeStructures]
  );
  const askChange = useCallback(
    async (text: string): Promise<ChangeResult> => {
      try {
        const { economies, indicators, period } = values;
        const made = await changeRequest(text, values, structures);
        // Edited while the words were read: what is there now stays.
        const now = useRequestStore.getState();
        if (now.answers !== values || now.structures !== chosenStructures) return { changed: false, text: messages.guidedFlow.change.moved };
        if (made.changed) {
          beforeChange.current = { fields: { economies, indicators, period }, widgets: structures };
          applyChange(made.fields, made.widgets);
        }
        return { changed: made.changed, text: made.text };
      } catch {
        return { changed: false, text: messages.guidedFlow.change.failed };
      }
    },
    [values, structures, chosenStructures, applyChange]
  );
  const undoChange = useCallback(() => {
    if (beforeChange.current) applyChange(beforeChange.current.fields, beforeChange.current.widgets);
    beforeChange.current = null;
  }, [applyChange]);
  // A size or an arrangement is a choice of pages, so it ends Freeform.
  const chooseLayout = useCallback(
    (next: PageArrangementId) => {
      setLayout(next);
      if (LIVE) setFreeform(false);
      // A size chosen for all the widgets is the size of all of them.
      if (structures.some(hasOwnSize)) changeStructures(structures.map(withoutOwnSize));
    },
    [setLayout, setFreeform, structures, changeStructures]
  );
  /** Leaves the report that is edited, for an empty request. */
  const startOver = useCallback(() => {
    useRequestStore.getState().startOver();
    setFurthest(0);
    setPickedFor(null);
    setFoundEconomies(null);
    setFoundIndicators(null);
    setFoundPeriod(null);
    setFound({});
    setError(null);
    setMoved(true);
    goToIndex(0);
  }, [goToIndex]);

  return {
    widgets: { structures, changeStructures, suggestions, dataCheck, checkAgain, skipCheck, indicators, saved, saveWidget, askChange, undoChange, scope: answers.scope },
    pages: { templates, suggestedTemplates, toggleTemplate, layout, setLayout: chooseLayout, summary, freeform, toggleFreeform, sections, setSections },
    stepStates, editing, startOver,
    missing: steps.flatMap((id) => missing[id] ?? []),
    suggestedIndicators,
    step, index, total, values, onChange, next, back, goTo, error, moved, building, foundEconomies, foundIndicators,
    customAudience, chooseAudience, corrections, undoCorrection, checking,
    foundType: typeByHand ? null : foundType, foundRegions: regions.map((region) => region.region) };
}
