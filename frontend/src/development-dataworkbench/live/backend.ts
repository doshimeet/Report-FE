// The editor's connection to the API: the actions, a report turned into the editor's own widgets, and
// each edit sent back. The calls go through development-dataworkbench/services. Switched on when every service the editor
// calls is live (see mode.ts).

import { create } from "zustand";

import { isLooked, keptLook } from "@/development-dataworkbench/domain/element-look";
import type { EvidenceRecord } from "@/development-dataworkbench/domain/evidence";
import type { RunStage } from "@/development-dataworkbench/domain/generation";
import { SOURCES, formatEconomies, formatIndicators, formatMonths, monthsIn, type RequestFields } from "@/development-dataworkbench/domain/request";
import { DEFAULT_ARRANGEMENT, getArrangement, type PageArrangementId } from "@/development-dataworkbench/domain/page-layout";
import { layoutFrom, placedSize, structurePages } from "@/development-dataworkbench/domain/structure-layout";
import type { PagePlan } from "@/development-dataworkbench/state/request-store";
import { FINDINGS, hasSections, isContents, sectionOf, sectionsOf, type ReportSection } from "@/development-dataworkbench/domain/report-sections";
import { usualTitle } from "@/development-dataworkbench/features/sections/usual-title";
import type { PageTemplateId } from "@/development-dataworkbench/domain/page-template";
import { parseEconomies, parseIndicators } from "@/development-dataworkbench/domain/request";
import { namesOfCodes, tileForName } from "@/development-dataworkbench/domain/tile-map";
import { MAX_ELEMENTS, indicatorsOf, structureHeight, structureProblem, type ElementKind, type WidgetPart, type WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";
import { isFull, moveElement as moved, placeAt, rowsHeight, withoutElement, type Side } from "@/development-dataworkbench/domain/element-rows";
import { LIVE_KIND_OF, LIVE_KINDS, apiTypeOf, isLiveKind, nearestSize, widgetHeight, widgetWidth, withInstanceIds, type LiveKind, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { computeLayout } from "@/development-dataworkbench/domain/layout";
import { setSectionStyle } from "@/development-dataworkbench/domain/widget-sections";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useElementFormats } from "@/development-dataworkbench/state/element-format-store";
import {
  ApiError,
  addWidget as addToPage,
  acceptProposal,
  addReportPage,
  assistWidget,
  changeWidgetElements,
  createReport as storeReport,
  deleteWidget,
  finalise as finaliseReport,
  generateReport,
  getClaim,
  getPageTemplates,
  getPersonas,
  getReport,
  listSuggestions,
  patchPageLayout,
  patchReportTitle,
  planReport,
  regenerateWidget,
  rejectProposal,
  resolveEconomyNames,
  resolveIndicatorNames,
  saveOutline,
  saveSections,
  saveWidgetDraft,
  setWidgetComputation,
  setWidgetLayout,
  startSuggestions,
  subscribeJobEvents,
} from "@/development-dataworkbench/services";
import type {
  ApiElement,
  ApiJob,
  ApiPage,
  ApiPeriod,
  ApiReport,
  ApiStep,
  ApiWidget,
  ApiWidgetLayout,
  ChartContent,
  CombinedContent,
  ElementContent,
  ElementEdit,
  ImageContent,
  IndicatorRef,
  Intake,
  KpiContent,
  AddWidgetInput,
  Mark,
  Suggestion,
  TemplatePage,
  TextContent,
  WidgetDraftInput,
  WidgetsPage,
  ElementSlot,
  ComputeQuery,
  WidgetComputation,
} from "@/development-dataworkbench/services";
import { queryOf, sameComputation } from "@/development-dataworkbench/domain/statistics";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useCalculations } from "@/development-dataworkbench/state/statistics-store";
import { useEvidenceStore } from "@/development-dataworkbench/state/evidence-store";
import { useGenerationStore } from "@/development-dataworkbench/state/generation-store";
import { dropParked, openReport as openLocalReport, setAsideFor } from "@/development-dataworkbench/state/reports-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useSessionStore } from "@/development-dataworkbench/state/session-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

import { DESIGN_SOURCE, apiElement, elementKindOf, isLiveDesign, useFigureViews, type LiveDesign } from "./designs";
import { fitReport, heightBeforeFit } from "./fit-report";
import { LIVE } from "./mode";
import { textOf } from "./text";
import { heightOf, sectionsLayout, sectionsOfLayout, toModel } from "./widget-model";

export { LIVE };
const m = messages.live;
// The kinds on the canvas of the API's widget types: what the widget menu offers with the API on.
export const API_TYPES = LIVE_KINDS;
export const isApiType = isLiveKind;

// The report on the canvas is kept for the tab, so a reload of the page brings it back. Always inside
// try/catch: where the browser blocks storage, it is not kept.
const KEPT = "atlas.report";

function keep(id: string | null) {
  try {
    if (id) sessionStorage.setItem(KEPT, id);
    else sessionStorage.removeItem(KEPT);
  } catch {
    // Not kept: a reload of the page starts without the report.
  }
}

function kept(): string | null {
  try {
    return sessionStorage.getItem(KEPT);
  } catch {
    return null;
  }
}

interface LiveState {
  report: ApiReport | null;
  /** What could not be done, as the catalogue says it. */
  notice: string | null;
  /** A job of this tab has waited a while to start. */
  waiting: boolean;
  /** The claim whose evidence is open. Null opens the first number of the widget. */
  claimId: string | null;
  /** The widget the figure was opened from. */
  claimWidget: string | null;
  /** The calculated figure whose source figure is open. */
  claimFrom: string | null;
  busy: boolean;
  /** The API could not be reached to save the last edits. They stay on the canvas and are sent again. */
  unsaved: boolean;
  /** A guided report on its way: its plan, and whether the API is planning it or fetching its data. */
  building: { plan: PagePlan; phase: "planning" | "generating"; steps: ApiStep[] } | null;
  /** The widget whose Refine dialog is open. */
  refiningId: string | null;
  /** The widgets the AI model suggests adding. Null until they were read. */
  suggested: Suggestion[] | null;
  suggesting: "no" | "running" | "done";
}

export const useLive = create<LiveState>()(() => ({
  report: null,
  notice: null,
  waiting: false,
  claimId: null,
  claimWidget: null,
  claimFrom: null,
  busy: false,
  unsaved: false,
  building: null,
  refiningId: null,
  suggested: null,
  suggesting: "no",
}));

// Each widget as the API last returned it, and the ones the author took off the canvas.
const known = new Map<string, ApiWidget>();
const removed = new Set<string>();
// Widgets with a call queued or on its way. One call per widget at a time.
const sending = new Set<string>();
// Widgets with an edit the API has not taken yet: queued, on its way, or waiting until the widget can
// take it. A reload keeps what the author changed in them.
const pending = new Set<string>();

let shownId: string | null = null;
// A layout save is queued or on its way.
let arranging = false;
// A layout change waits to be saved: a reload keeps the order, the page breaks and the sizes of the canvas.
let keepLayout = false;
let refusing = false;

// The writes of this tab go out one at a time: each one also writes the report, and two at once end in
// a 409. A reload waits its turn too, so it never reads the report while a write is on its way.
let writes: Promise<unknown> = Promise.resolve();

function inTurn<T>(call: () => Promise<T>): Promise<T> {
  const next = writes.then(call, call);
  writes = next.catch(() => {});
  return next;
}

// Saves the API could not be reached for go out again by themselves, each time after a longer wait, and at once
// when the browser is back online (owner request 2026-12-23: no edit is lost). Times PROPOSED (R-35).
const FIRST_WAIT_MS = 2000;
const LONGEST_WAIT_MS = 30000;
let wait = FIRST_WAIT_MS;
let later: ReturnType<typeof setTimeout> | null = null;
// How often in a row the save of a widget met a newer copy on the API.
const met = new Map<string, number>();
const MOST_MEETINGS = 3;

/** True when the API did not take a call for a reason that passes: it was away, too busy, or the sign-in ended. */
function passes(error: unknown): boolean {
  return error instanceof ApiError && (error.type === "unavailable" || error.status === 401 || error.status === 408 || error.status === 429 || error.status >= 500);
}

const isStale = (error: unknown) =>
  error instanceof ApiError && error.status === 409 && (error.problem?.type?.endsWith("/stale-write") || error.code === "stale-write");

function saveLater() {
  useLive.setState({ unsaved: true });
  if (later) return;
  later = setTimeout(saveNow, wait);
  wait = Math.min(wait * 2, LONGEST_WAIT_MS);
}

/** Sends the edits that wait for the API to be back. */
export function saveNow() {
  if (later) clearTimeout(later);
  later = null;
  for (const id of [...pending]) push(id);
  arrange();
  // Undone in the meantime: nothing is left to send.
  if (sending.size === 0 && !arranging) saveWorked();
}

function saveWorked() {
  wait = FIRST_WAIT_MS;
  if (!later && useLive.getState().unsaved) useLive.setState({ unsaved: false });
}

function forgetSaves() {
  if (later) clearTimeout(later);
  later = null;
  wait = FIRST_WAIT_MS;
  met.clear();
  pending.clear();
  useLive.setState({ unsaved: false });
}

/** Resolves once no write waits or runs and the canvas has no edit left to send. Edits the API could not be
 *  reached for are tried once more: when they still fail, what would go on without them is refused. */
async function settled() {
  let tried = false;
  for (;;) {
    const last = writes;
    await last;
    if (last !== writes) continue;
    if (sending.size === 0 && !arranging) {
      if (!later) return;
      if (tried) throw new Refusal(m.notSaved);
      tried = true;
      saveNow();
      continue;
    }
    await new Promise((done) => setTimeout(done, 100));
  }
}

/** An error whose message is a catalogue text already: what the editor refuses, or why a job failed. */
class Refusal extends Error {}

const problems: Partial<Record<string, string>> = m.problems;

/** What went wrong, as the catalogue says it (R-33), with the reference that finds it in the logs. */
export function reasonOf(error: unknown): string {
  if (error instanceof Refusal) return error.message;
  if (!(error instanceof ApiError)) return m.errors.unexpected;
  const type = error.problem?.type?.split("/").pop();
  // Refused before any work started: this installation has no AI model at all. A model that did not answer fails a job.
  const text = type === "model-unavailable" ? m.noModel : (type && problems[type]) || m.errors[error.type];
  return error.correlationId ? `${text} ${messages.auth.reference(error.correlationId)}` : text;
}

/** Why a job did not succeed. The logs know a job by its ID. */
function jobReason(job: ApiJob): string {
  const text = (job.error && problems[job.error.code]) || m.errors.unexpected;
  return `${text} ${messages.auth.reference(job.id)}`;
}

/** Runs one action on the API. What goes wrong is shown to the author, and so is a press while one runs. */
async function attempt(action: () => Promise<void>): Promise<boolean> {
  if (useLive.getState().busy) {
    useLive.setState({ notice: m.oneAtATime });
    return false;
  }
  useLive.setState({ busy: true, notice: null });
  try {
    await action();
    return true;
  } catch (error) {
    useLive.setState({ notice: reasonOf(error) });
    return false;
  } finally {
    useLive.setState({ busy: false });
  }
}

function stageOf(state: ApiWidget["state"], stage?: "claims" | "write" | null): RunStage | null {
  if (state === "hidden") return null;
  if (state === "planned") return "queued";
  if (state === "generating") return stage === "write" ? "writing" : "loading";
  return state === "failed" ? "failed" : "done";
}

/** True for a page of widgets. The sections around them stand on pages of their own. */
const isFindingsPage = (page: ApiPage) => page.widgets.length === 0 || page.widgets.some((widget) => !widget.section);

/** The page a widget is added to: the last page of widgets, so the closing sections stay behind it. */
const pageToAddTo = (report: ApiReport) => report.pages.findLast(isFindingsPage) ?? report.pages.at(-1);

/** The widget that is drawn already, when nothing in it changed: a widget that is the same is not drawn again, which
 *  was seen as a flicker while a report is made or saved (owner request 2026-12-23). */
const unchanged = (next: WidgetModel, drawnNow: WidgetModel) => (same(next, drawnNow) ? drawnNow : next);

/** Puts a report from the API on the canvas. A job gives the step each widget is at. */
function show(report: ApiReport, job?: ApiJob) {
  const canvas = useDraftStore.getState().widgets;
  const onCanvas = new Map(canvas.map((widget) => [widget.id, widget]));
  const again = report.id === shownId;
  // Edits are kept only while the report takes them. A finalised report is drawn as the API holds it.
  const open = again && report.status !== "finalised";
  const before = new Map(known);
  known.clear();
  // A report made before 2026-12-24 can hold a table of contents. It is not drawn, and it stays as the API has it.
  for (const page of report.pages) for (const widget of page.widgets) if (!isContents(widget.section)) known.set(widget.id, widget);
  const steps = new Map(job?.widgets.map((entry) => [entry.widget_id, entry.stage]));
  // Before Generate there is no run, so a planned widget shows its plan and no progress.
  const planned = report.status === "intake" || report.status === "planning" || report.status === "outline";
  const stages: Record<string, RunStage> = {};
  for (const widget of known.values()) {
    const stage = planned ? null : stageOf(widget.state, steps.get(widget.id));
    if (stage) stages[widget.id] = stage;
  }
  // A widget taken off the canvas stays off once the API hides it, and while its delete waits or is on its way.
  const off = (widget: ApiWidget) =>
    removed.has(widget.id) && (widget.state === "hidden" || (open && pending.has(widget.id)));
  // The API makes one page for each template of the request, in its order.
  const templates = (report.intake.pages ?? []).map((page) => ("template" in page ? page.template : undefined));
  // The sections around the widgets have pages of their own, which come from no template.
  const holdsWidgets = report.pages.filter(isFindingsPage);
  let models = report.pages
    .flatMap((page) =>
      page.widgets
        .filter((widget) => !off(widget) && !isContents(widget.section))
        .map((widget) => ({ widget, template: templates[holdsWidgets.indexOf(page)] }))
    )
    .map(({ widget, template }, index) => {
      // The pages of the API are parts of the report, not sheets: widgets run on from one to the next, and only a
      // page the author started is one (owner request 2026-12-23).
      const model = toModel(widget, index, index > 0 && widget.layout?.page_break_before === true, template);
      const local = onCanvas.get(widget.id);
      const format = useElementFormats.getState().byWidget[widget.id];
      if (format) model.sections = setSectionStyle(model.sections, "content", format);
      if (!local || !again) return model;
      // Still at the height it started at: it follows its new data, which can bring a comment.
      const start = before.get(widget.id);
      const unsized = start !== undefined && widgetHeight(local) === heightOf(start);
      // What the API does not store stays as it is on the canvas: where a widget sits, and its own size.
      // So do its readable id and a row of its own.
      const kept: WidgetModel = {
        ...model,
        instanceId: local.instanceId,
        position: local.position,
        width: local.width,
        height: unsized ? model.height : local.height,
        rowBreakBefore: local.rowBreakBefore,
      };
      if (!open) return unchanged(kept, local);
      if (keepLayout) {
        kept.size = local.size;
        kept.pageBreakBefore = local.pageBreakBefore;
      }
      // The order, the format and the removal of its parts, until they are saved. A widget being made takes no layout yet.
      if (keepLayout || widget.state === "planned" || widget.state === "generating") kept.sections = local.sections;
      // A title typed with a space around it, which the API trims.
      if (local.title.trim() === widget.title) kept.title = local.title;
      // An edit the API has not taken yet stays: each field the author changed since the API's last copy.
      const old = before.get(widget.id);
      if (old && pending.has(widget.id) && "api" in local.content) {
        const mine = local.content.api;
        if (local.title !== old.title) kept.title = local.title;
        if (local.hidden !== (old.state === "hidden")) kept.hidden = local.hidden;
        kept.content = {
          type: LIVE_KIND_OF[widget.type],
          api: {
            ...widget,
            content: same(mine.content, old.content) ? widget.content : mine.content,
            insight: same(mine.insight?.children, old.insight?.children) ? widget.insight : mine.insight,
            computations: placingOf(local, old) === null ? widget.computations : mine.computations,
          },
        };
      }
      return unchanged(kept, local);
    });
  if (open && keepLayout) {
    // The canvas keeps its order. A widget new to it goes after the one before it in the API's order.
    const at = new Map(canvas.map((widget, index) => [widget.id, index]));
    let last = -1;
    models = models
      .map((model) => {
        const index = at.get(model.id);
        if (index !== undefined) last = index;
        return { model, key: index ?? last + 0.5 };
      })
      .sort((a, b) => a.key - b.key)
      .map(({ model }) => model);
  }
  useLive.setState({ report });
  // The lists of reports and the chats know a report by its id on the server.
  if (useRequestStore.getState().reportId !== report.id) {
    dropParked(report.id);
    useRequestStore.setState({ reportId: report.id });
  }
  if (!same(stages, useGenerationStore.getState().stages)) useGenerationStore.setState({ stages });
  // A new report starts a new canvas, with nothing open or selected. A reload keeps its blank pages and its
  // page layout.
  if (!again) {
    useDraftStore.getState().loadWidgets(models);
    useViewStore.setState({ editingId: null, selectedId: null, selectedPage: null });
    useLive.setState({ refiningId: null, suggested: null, suggesting: "no" });
  } else {
    // A widget new to the canvas gets the next number of its kind. A deleted one keeps its own for Undo.
    const undo = (useDraftStore.getState().removed ?? []).map((entry) => entry.widget);
    const next = withInstanceIds(models, undo);
    if (next.length !== canvas.length || next.some((widget, at) => widget !== canvas[at])) useDraftStore.setState({ widgets: next });
  }
  shownId = report.id;
}

async function redraw(id: string, job?: ApiJob) {
  const report = await getReport(id);
  // The canvas may hold another report by now.
  if (useLive.getState().report?.id === id) show(report, job);
}

/** Draws the report again, once the writes before it are done. */
function reload(job?: ApiJob): Promise<void> {
  const id = useLive.getState().report?.id;
  return id ? inTurn(() => redraw(id, job)) : Promise.resolve();
}

const ongoing = (job: ApiJob | null) => job === null || job.status === "queued" || job.status === "running";

/**
 * Follows a job on the stream of the API until it is finished. The canvas is drawn again each time
 * the job moves, unless quiet. The API closes a stream after a while, and a job still going is then
 * followed on a new one. A stream that breaks is opened again three times, each after a longer wait.
 */
function follow(jobId: string, quiet = false): Promise<void> {
  const reportId = useLive.getState().report?.id;
  return new Promise((resolve, reject) => {
    let seen = "";
    // The steps of the jobs before this one stay above its own.
    const before = useLive.getState().building?.steps ?? [];
    let last: ApiJob | null = null;
    let over = false;
    let tries = 0;
    let stop = () => {};
    let drawn: Promise<void> = Promise.resolve();
    const clearWaiting = () => {
      clearTimeout(slow);
      if (useLive.getState().waiting) useLive.setState({ waiting: false });
    };
    const end = (error?: unknown) => {
      if (over) return;
      over = true;
      clearWaiting();
      stop();
      if (error) reject(error);
      else resolve();
    };
    // The job runs on in the API while nothing follows it, so the report is read again until it is done.
    const lost = (error: unknown) => {
      if (!over && reportId) void watch(reportId, false);
      end(error);
    };
    // Still queued after a while: the author is told it waits. The job is followed on, so it shows once it starts.
    const slow = setTimeout(() => {
      if (!over) useLive.setState({ waiting: true });
    }, 20000);
    const open = () => {
      stop = subscribeJobEvents(
        jobId,
        ({ data }) => {
          const job = data as ApiJob;
          last = job;
          tries = 0;
          if (job.status !== "queued") clearWaiting();
          const { building } = useLive.getState();
          if (building && job.steps) useLive.setState({ building: { ...building, steps: [...before, ...job.steps] } });
          const now = job.status + JSON.stringify(job.widgets);
          const moved = now !== seen;
          seen = now;
          // One redraw at a time, in the order of the events.
          drawn = drawn.then(() => (!quiet && moved ? reload(job) : undefined)).catch(lost);
          if (job.status === "succeeded") void drawn.then(() => end());
          else if (!ongoing(job)) {
            void drawn.then(() => end(new Refusal(jobReason(job))));
          }
        },
        (error) => {
          if (over || !ongoing(last)) return;
          if (!error) {
            // Closed as planned, after its longest time. A pause, so a server that closes at once is not asked in a loop.
            setTimeout(() => {
              if (!over) open();
            }, 1000);
          } else if (tries < 3) {
            tries += 1;
            setTimeout(() => {
              if (!over) open();
            }, 2000 * tries);
          } else lost(error);
        },
        LIVE
      );
    };
    open();
  });
}

/**
 * A report that work runs on with no job followed, as after a page reload, is read again every 2 seconds.
 * Unread, it is read until one read works.
 */
async function watch(id: string, read = true) {
  const working = (report: ApiReport | null) =>
    report?.id === id &&
    (report.status === "planning" ||
      report.status === "generating" ||
      report.pages.some((page) => page.widgets.some((widget) => widget.state === "generating")));
  while (!read || working(useLive.getState().report)) {
    await new Promise((done) => setTimeout(done, 2000));
    if (useLive.getState().report?.id !== id) return;
    read = await reload().then(
      () => true,
      () => false
    );
  }
}

/** Starts a call whose answer may turn out not to be needed, so its failure counts only where it is awaited. */
function started<T>(call: Promise<T>): Promise<T> {
  call.catch(() => {});
  return call;
}

const CODE = /^[A-Z]{3}$/;

/** Stores the request as a report and has it planned. Names are looked up, since the API takes codes. */
// The columns that each width of the guided flow's page layout asks for, as the API names its layouts.
const COLUMNS_OF = { full: "one-column", half: "two-columns", third: "three-columns" } as const;

/** The pages picked in the guided flow, as the API takes them: each template with the layout of the
 *  chosen width, or the first layout it offers when it has no layout of that width. */
async function guidedPages(plan: PagePlan, indicators: Map<string, IndicatorRef>): Promise<(TemplatePage | WidgetsPage)[]> {
  if (plan.widgets) return widgetPages(plan.widgets, plan, indicators);
  const offered = new Map((await getPageTemplates()).map((template) => [template.id, template.layouts]));
  const wanted = COLUMNS_OF[getArrangement(plan.layout).size];
  return plan.templates.flatMap((id) => {
    const layouts = offered.get(id);
    if (!layouts || layouts.length === 0) return [];
    return [{ template: id, layout: layouts.includes(wanted) ? wanted : layouts[0] }];
  });
}

/** The most widgets the API takes on one page. */
const PAGE_LIMIT = 20;

/** The elements of a widget as the API takes them. The widget has the first indicator; an element names another. */
function withIndicators(widget: WidgetStructure, indicators: Map<string, IndicatorRef>) {
  const refOf = (name: string | null) => (name && indicators.get(name)) || null;
  const own = refOf(widget.elements.find((part) => part.indicator !== null)?.indicator ?? null);
  return {
    indicator: own,
    elements: widget.elements.map((part) => {
      const ref = refOf(part.indicator);
      return { ...apiElement(part.type), ...(part.topic ? { topic: part.topic } : {}), ...(ref && own && (ref.id !== own.id || ref.database !== own.database) ? { indicator: ref } : {}) };
    }),
  };
}

/** The widgets the person built, laid out in pages of the chosen arrangement, each at its own size where it
 *  has one. Freeform has no pages, so they go to the API together. */
function widgetPages(widgets: WidgetStructure[], plan: PagePlan, indicators: Map<string, IndicatorRef>): WidgetsPage[] {
  const columns = COLUMNS_OF[plan.freeform ? "half" : getArrangement(plan.layout).size];
  return structurePages(widgets, plan)
    .flatMap((page) => Array.from({ length: Math.ceil(page.length / PAGE_LIMIT) }, (_, at) => page.slice(at * PAGE_LIMIT, (at + 1) * PAGE_LIMIT)))
    .map((page) => ({
      layout: columns,
      widgets: page.map((widget) => {
        const { size, height } = placedSize(widget, plan);
        return {
          title: widget.title.trim() || null,
          width: size,
          ...withIndicators(widget, indicators),
          layout: { height_px: height },
        };
      }),
    }));
}

/** The elements of a widget as it is now: those of its plan, with the chart and the figures it shows. `names`
 *  has the report's indicators by ID, as its request calls them. */
function plannedParts(api: ApiWidget, names: ReadonlyMap<string, string>): WidgetPart[] {
  const nameOf = (one?: { id: string; name?: string } | null) => (one ? (names.get(one.id) ?? one.name ?? null) : null);
  const own = nameOf(api.plan?.indicator);
  const planned = api.plan?.elements ?? [];
  const contents = api.type === "combined" ? ((api.content as CombinedContent | null)?.elements ?? []) : [{ type: api.type, content: api.content as ElementContent | null }];
  const count = Math.max(contents.length, planned.length);
  return Array.from({ length: count }, (_, at) => {
    const plan = planned[at];
    const { type, content } = contents[at] ?? { type: plan.type, content: null };
    const shown = (content ?? {}) as { chart_type?: ApiElement["chart_type"]; figures?: ApiElement["figures"] };
    const kind = elementKindOf({ type: type as ApiElement["type"], chart_type: shown.chart_type ?? plan?.chart_type, figures: shown.figures ?? plan?.figures });
    return { type: kind, indicator: kind === "image" ? null : (nameOf(plan?.indicator) ?? own), ...(kind === "text" && plan?.topic ? { topic: plan.topic } : {}) };
  });
}

/** True for a title the API made from the indicator and the period, which a changed request makes anew. */
function isGivenTitle({ title, plan }: ApiWidget): boolean {
  if (!plan) return false;
  const name = (plan.indicator.name ?? "").split(" (")[0];
  return name !== "" && title.startsWith(name) && / in \S+$| since \S+$|, \S+ to \S+$| by (year|month)$|, \S*\d{4}\S*$/.test(title);
}

/** The widgets as they are on the canvas, as the guided flow edits them, with the layout they are in. */
function structuresOnCanvas(freeform: boolean, names: ReadonlyMap<string, string>): { layout: PageArrangementId; widgets: WidgetStructure[] } | null {
  const shown = useDraftStore.getState().widgets.filter((widget) => !widget.hidden && "api" in widget.content && !sectionOf(widget));
  const report = useLive.getState().report;
  const fullest = Math.max(1, ...computeLayout(shown, "multi", { orientation: "portrait" }).pages.map((page) => page.widgetIds.length));
  const items = shown.flatMap((model) => {
    if (!("api" in model.content)) return [];
    const { api } = model.content;
    const elements = plannedParts(api, names);
    if (elements.length === 0) return [];
    const widget = { id: model.id, title: isGivenTitle({ ...api, title: model.title }) ? "" : model.title, elements };
    return [{ widget, size: nearestSize(widgetWidth(model)), height: report ? heightBeforeFit(report.id, model) : widgetHeight(model) }];
  });
  return items.length > 0 ? layoutFrom(items, fullest, freeform) : null;
}

// The reports made as Freeform in the guided flow, so they open on a freeform canvas again. The API keeps
// no such choice, so it is kept in this browser.
const FREEFORM_KEY = "atlas-freeform-reports";
const freeformReports = {
  ids(): string[] {
    try {
      return JSON.parse(localStorage.getItem(FREEFORM_KEY) ?? "[]") as string[];
    } catch {
      return [];
    }
  },
  has(id: string) {
    return typeof localStorage !== "undefined" && this.ids().includes(id);
  },
  add(id: string) {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(FREEFORM_KEY, JSON.stringify([...this.ids().filter((one) => one !== id), id].slice(-200)));
  },
};

/**
 * Puts the open report back into the guided flow's answers as it is now: its request, its widgets with their
 * sizes, and its layout, so Edit the request starts from it (owner requests 2026-12-14 and 22). The API cannot
 * change the request of a report it holds, so building the edited request makes a new report.
 */
export function editRequestAnswers() {
  const { fields } = useRequestStore.getState();
  const report = useLive.getState().report;
  const templates = (report?.intake.pages ?? []).flatMap((page) => ("template" in page ? [page.template as PageTemplateId] : []));
  const freeform = report ? freeformReports.has(report.id) : false;
  const named = parseIndicators(fields.indicators);
  const names = new Map((report?.intake.indicators ?? []).flatMap(({ id }, at) => (named[at] ? [[id, named[at]] as const] : [])));
  const canvas = report ? structuresOnCanvas(freeform, names) : null;
  // A widget added from the chat can show an indicator the request does not name yet.
  const added = (canvas?.widgets ?? []).flatMap(indicatorsOf).filter((name) => !named.includes(name));
  useRequestStore.setState({
    answers: {
      ...fields,
      // A report read from the API has codes, and the form names its economies.
      economies: formatEconomies(namesOfCodes(parseEconomies(fields.economies))),
      indicators: formatIndicators([...new Set([...named, ...added])]),
    },
    templates: templates.length > 0 ? templates : null,
    structures: canvas?.widgets ?? null,
    // A report of widgets alone stays one (owner request 2026-12-23): Report, in the Layout step, suggests sections.
    sections: report ? (sectionsOf(useDraftStore.getState().widgets, usualTitle) ?? (canvas ? [{ id: FINDINGS }] : null)) : null,
    layout: canvas?.layout ?? DEFAULT_ARRANGEMENT,
    freeform,
  });
}

/**
 * Opens the report on the canvas in the guided flow. Answers changed there before stay, as long as the report
 * itself is still what they were made from. False when no report is open.
 */
export function editReport(): boolean {
  const report = useLive.getState().report;
  if (!report) return false;
  const before = useRequestStore.getState();
  const { answers, templates, structures, sections, layout, freeform, editing } = before;
  editRequestAnswers();
  const now = useRequestStore.getState();
  const from = JSON.stringify([now.answers, now.structures, now.sections, now.layout, now.freeform]);
  if (editing?.id === report.id && editing.from === from) useRequestStore.setState({ answers, templates, structures, sections, layout, freeform });
  else useRequestStore.setState({ editing: { id: report.id, title: report.title, request: now.answers.request, from } });
  return true;
}

/** The indicators of the open report by their ID. One that no widget shows has only its ID for a name, and
 *  Data360 finds nothing by an ID, so a new report made from this one takes it from here. */
let reportIndicators = new Map<string, IndicatorRef>();

/** The request as the API takes it, without pages, and its indicators by the name the person gave. Names
 *  are looked up, since the API takes codes. Throws a Refusal for a name that is not found. */
export async function intakeOf(fields: RequestFields): Promise<{ intake: Intake; byName: Map<string, IndicatorRef> }> {
  const years = (fields.period.match(/\d{4}/g) ?? []).map(Number).sort();
  const months = monthsIn(fields.period);
  if (years.length === 0) throw new Refusal(m.periodYears);
  const parts = parseEconomies(fields.economies);
  if (parts.length === 0) throw new Refusal(m.noEconomies);
  // A code such as KEN is taken as it is, and an economy of the picker's list has its World Bank code there.
  // Each lookup can take a second, so only other names are looked up, all at once.
  const codeOf = (name: string) => (CODE.test(name) ? name : tileForName(name)?.iso3);
  const lookups = parts.map((name, at) => {
    const next = parts[at + 1];
    // A World Bank name can hold a comma, as "Korea, Rep." does. A part is first tried with the next one,
    // and only an economy of exactly that name is taken. That try is a guess, so its failure stops nothing.
    const known = codeOf(name);
    const joined = next && !CODE.test(name) && !CODE.test(next) && !(known && codeOf(next)) ? `${name}, ${next}` : null;
    return {
      name,
      exact: joined
        ? resolveEconomyNames(joined).then(
            (matches) => matches.find((match) => match.name.toLowerCase() === joined.toLowerCase()),
            () => undefined
          )
        : undefined,
      own: known ?? started(resolveEconomyNames(name).then((matches) => matches[0]?.code)),
    };
  });
  const economies: string[] = [];
  for (let at = 0; at < lookups.length; at += 1) {
    const { name, exact, own } = lookups[at];
    const joined = await exact;
    if (joined) at += 1;
    const code = joined?.code ?? (await own);
    if (!code) throw new Refusal(m.noEconomy(name));
    // The API takes each economy once.
    if (!economies.includes(code)) economies.push(code);
  }
  // The API takes a comparative analysis with two economies or more.
  if (fields.reportTypeId === "comparative-analysis" && economies.length < 2) throw new Refusal(m.twoEconomies);
  const indicators: { database: string; id: string }[] = [];
  const byName = new Map<string, IndicatorRef>();
  const searches = parseIndicators(fields.indicators).map((name) => {
    // The words before a bracket are searched, without commas: Data360 finds nothing for a search with a
    // comma in it. A match with exactly the typed name wins.
    const q = name.split("(")[0].replace(/,/g, " ").replace(/\s+/g, " ").trim();
    const known = reportIndicators.get(name);
    return { name, known, found: known ? Promise.resolve([]) : started(resolveIndicatorNames(q, economies[0])) };
  });
  for (const { name, known, found } of searches) {
    if (known) {
      byName.set(name, known);
      indicators.push(known);
      continue;
    }
    const matches = await found;
    const match =
      matches.find((entry) => entry.name.toLowerCase() === name.toLowerCase()) ??
      matches.find((entry) => entry.available) ??
      matches[0];
    if (!match) throw new Refusal(m.noIndicator(name));
    byName.set(name, { database: match.database.id, id: match.id });
    if (!indicators.some((one) => one.id === match.id && one.database === match.database.id)) {
      indicators.push({ database: match.database.id, id: match.id });
    }
  }
  const personas = await getPersonas();
  const persona =
    personas.find((entry) => entry.id === fields.personaId.replace(/-/g, "_")) ?? personas[0];
  // A tone can hold a comma, so the length is what follows the last one.
  const cut = fields.toneLength.lastIndexOf(",");
  const tone = (cut < 0 ? fields.toneLength : fields.toneLength.slice(0, cut)).trim();
  const length = cut < 0 ? "" : fields.toneLength.slice(cut + 1).trim();
  const intake: Intake = {
    request: fields.request,
    report_type: fields.reportTypeId === "from-scratch" ? "scratch" : fields.reportTypeId.replace(/-/g, "_"),
    persona: { id: persona.id, version: persona.version },
    audience: fields.audience || persona.audience,
    tone: tone || persona.tone,
    length: length || persona.length,
    economies,
    indicators,
    period: months
      ? { from: months.from, to: months.to, from_month: months.fromMonth, to_month: months.toMonth }
      : { from: years[0], to: years[years.length - 1] },
    ...(fields.personaId === "custom" && fields.role?.trim() ? { role: fields.role.trim() } : {}),
    // Only the sources offered now: answers saved before may name ones since taken out.
    sources: (fields.sources ?? []).filter((id) => SOURCES.some((source) => source.id === id)),
    external_publishing: fields.externalPublishing ?? false,
  };
  return { intake, byName };
}

/** Lists the reading of the request as the first step of a guided report: its names are looked up here. */
async function reading<T>(read: () => Promise<T>): Promise<T> {
  const list = (status: ApiStep["status"], ms: number | null) => {
    const { building } = useLive.getState();
    if (!building) return;
    const step: ApiStep = { id: 0, type: "understand", status, tool: null, subject: null, by: null, source: null, count: null, at: new Date().toISOString(), ms };
    useLive.setState({ building: { ...building, steps: [step] } });
  };
  const from = performance.now();
  list("running", null);
  try {
    const made = await read();
    list("done", Math.round(performance.now() - from));
    return made;
  } catch (error) {
    list("failed", Math.round(performance.now() - from));
    throw error;
  }
}

/**
 * Stores the request and has the API plan it, so the outline is on the canvas. With pages, the plan
 * is those pages (the guided flow); without, it follows the report type.
 */
export function createReport(fields: RequestFields, plan?: PagePlan): Promise<boolean> {
  return attempt(async () => {
    const { intake, byName } = await reading(() => intakeOf(fields));
    // Freeform with no widgets has nothing to ask for: the API plans them from the report type.
    const pages = plan && (plan.widgets || !plan.freeform) ? await guidedPages(plan, byName) : null;
    const report = await inTurn(() => storeReport({ intake: { ...intake, pages, ...(plan?.sections && hasSections(plan.sections) ? { sections: plan.sections } : {}) } }));
    keep(report.id);
    removed.clear();
    forgetSaves();
    useLive.setState({ report });
    if (plan?.freeform) freeformReports.add(report.id);
    const { job_id } = await inTurn(() => planReport(report.id));
    await follow(job_id);
    useViewStore.getState().setLayoutMode(freeformReports.has(report.id) ? "freeform" : "multi");
  });
}

/**
 * The guided flow's report: stored with the pages the person picked and generated at once, since
 * the flow's last step showed the pages and the cost and was confirmed there.
 */
export async function startGuided(fields: RequestFields, plan: PagePlan): Promise<boolean> {
  // The canvas says what is happening from the first moment, with the chosen pages drawn ahead.
  useLive.setState({ building: { plan, phase: "planning", steps: [] } });
  try {
    if (!(await createReport(fields, plan))) return false;
    if (useLive.getState().report?.status !== "outline") return true;
    useLive.setState((state) => ({ building: { plan, phase: "generating", steps: state.building?.steps ?? [] } }));
    const made = await generate();
    const id = useLive.getState().report?.id;
    if (made && id) await fitReport(id, plan);
    return made;
  } finally {
    useLive.setState({ building: null });
  }
}

/** Brings back the report that was on the canvas before the page was loaded again. */
export async function resume(): Promise<boolean> {
  const id = kept();
  if (!id || useLive.getState().report || useLive.getState().busy) return false;
  return open(id);
}

/**
 * Puts a report the API holds on the canvas, as one made elsewhere: by Add to report in the chat
 * (H10). Waits for the edits of the report on the canvas before, so none is lost.
 */
export async function openReport(id: string): Promise<boolean> {
  // A canvas emptied for a report that was then not made holds nothing to read again.
  if (useLive.getState().report?.id === id && useRequestStore.getState().created) {
    await reload();
    return true;
  }
  try {
    await settled();
  } catch (error) {
    // The report with edits that are not saved stays open.
    useLive.setState({ notice: reasonOf(error) });
    return false;
  }
  removed.clear();
  forgetSaves();
  keep(id);
  return open(id);
}

// The report asked for last, by the chat or a list. Only that one opens, however fast the choices follow.
let wanted: string | null = null;

/** Forgets a report that waits to be opened: the person went somewhere that has none. */
export function cancelSwitch() {
  wanted = null;
}

/**
 * Opens the report that belongs to what the person chose (owner request 2026-12-23: the canvas follows the
 * chat). It waits for work on the open report, so nothing is lost. False when the report could not be opened;
 * the one before then stays.
 */
export async function switchReport(id: string): Promise<boolean> {
  wanted = id;
  while (useLive.getState().busy || useLive.getState().building) {
    await new Promise((done) => setTimeout(done, 100));
    if (wanted !== id) return true;
  }
  const { report } = useLive.getState();
  if (report?.id === id && useRequestStore.getState().created) return true;
  const opened = await openReport(id);
  // The canvas still holds the report before it, which a reload of the page then brings back.
  if (!opened && useLive.getState().report) keep(useLive.getState().report?.id ?? null);
  return opened;
}

/** Opens a report from a list of this session: the API's, or the one kept in the browser in the demo. */
export async function openListed(id: string): Promise<boolean> {
  if (LIVE) return switchReport(id);
  openLocalReport(id);
  return true;
}

/** A period of the API as the request form writes it. */
export function periodText({ from, to, from_month, to_month }: ApiPeriod): string {
  return from_month && to_month ? formatMonths({ from, to, fromMonth: from_month, toMonth: to_month }) : `${from} to ${to}`;
}

/** Gives the report another title. */
export function renameReport(title: string): Promise<boolean> {
  return attempt(async () => {
    const id = useLive.getState().report?.id;
    if (!id) return;
    await settled();
    await inTurn(async () => {
      await patchReportTitle(id, title);
      await redraw(id);
    });
  });
}

async function open(id: string): Promise<boolean> {
  // Busy meanwhile, so the form that opens by itself on a reload says that work is going on.
  useLive.setState({ busy: true });
  try {
    const report = await getReport(id);
    const { intake } = report;
    setAsideFor(id);
    // The form takes indicators by name. The plan of a widget gives the name of its indicator.
    reportIndicators = new Map(intake.indicators.map(({ database, id }) => [id, { database, id }]));
    const names = new Map(
      report.pages
        .flatMap((page) => page.widgets)
        .flatMap(({ plan }) => (plan ? [plan.indicator, ...(plan.elements ?? []).flatMap(({ indicator }) => indicator ?? [])] : []))
        .flatMap(({ id, name }) => (name ? [[id, name] as const] : []))
    );
    useRequestStore.setState({
      created: true,
      fields: {
        request: intake.request,
        reportTypeId:
          intake.report_type === "scratch" ? "from-scratch" : intake.report_type.replace(/_/g, "-"),
        // A role of the author's own is sent beside a persona, and is the Custom choice of the form.
        personaId: intake.role ? "custom" : intake.persona.id.replace(/_/g, "-"),
        audience: intake.audience,
        toneLength: `${intake.tone}, ${intake.length}`,
        economies: intake.economies.join(", "),
        indicators: intake.indicators.map((indicator) => names.get(indicator.id) ?? indicator.id).join("; "),
        role: intake.role ?? "",
        period: periodText(intake.period),
        // An API that does not keep these two: the choices made in this browser stay.
        sources: intake.sources?.length ? intake.sources : (useRequestStore.getState().fields.sources ?? []),
        externalPublishing: intake.external_publishing ?? useRequestStore.getState().fields.externalPublishing ?? false,
      },
    });
    show(report);
    useViewStore.getState().setLayoutMode(freeformReports.has(report.id) ? "freeform" : "multi");
    void watch(id);
    return true;
  } catch (error) {
    // Only a report the API no longer has is forgotten. After any other failure the next load tries again.
    if (error instanceof ApiError && error.status === 404) keep(null);
    else useLive.setState({ notice: reasonOf(error) });
    return false;
  } finally {
    useLive.setState({ busy: false });
  }
}

async function build(id: string) {
  const { job_id } = await inTurn(() => regenerateWidget(id));
  await follow(job_id);
}

/** Generate. A report is generated once, so a second press builds the failed widgets again. */
export function generate(): Promise<boolean> {
  return attempt(async () => {
    const report = useLive.getState().report;
    if (!report) return;
    if (report.status === "outline") {
      // The order and the widths on the canvas are saved first.
      await settled();
      if (removed.size > 0) {
        // What the author took off the outline is not generated. The API deletes it.
        await inTurn(async () => {
          const stored = await getReport(report.id);
          const saved = await saveOutline(
            report.id,
            stored.pages.map((page) => ({
              id: page.id,
              widgets: page.widgets.filter((widget) => !removed.has(widget.id)).map(({ id }) => ({ id })),
            })),
            stored.row_version
          );
          removed.clear();
          show(saved);
        });
      }
      const { job_id } = await inTurn(() => generateReport(report.id));
      // The run starts once the API has taken it.
      useGenerationStore.getState().begin([...known.keys()]);
      await follow(job_id);
    } else {
      // A failure that another try would not change, such as no data at the source, is left as it is.
      const failed = [...known.values()].filter(
        (widget) => widget.state === "failed" && widget.failure?.retryable !== false && !removed.has(widget.id)
      );
      if (failed.length === 0) throw new Refusal(m.nothingToBuild);
      for (const widget of failed) await build(widget.id);
    }
  });
}

export function rebuild(id: string): Promise<boolean> {
  return attempt(async () => {
    if (known.get(id)?.failure?.retryable === false) return;
    await build(id);
  });
}

/**
 * Adds a widget at the end of the last page: an API type, or a design of the menu, which adds its API
 * type and then draws it in its chart style or figure view.
 */
export function addWidget(choice: LiveKind | LiveDesign): Promise<boolean> {
  const source = isLiveDesign(choice) ? DESIGN_SOURCE[choice] : { type: choice };
  const type = apiTypeOf(source.type);
  return attempt(async () => {
    const report = useLive.getState().report;
    const page = report?.status === "draft" ? pageToAddTo(report) : undefined;
    if (!report || !page) throw new Refusal(m.addAfterGenerate);
    // A report that names no indicator takes only a text written by hand.
    const byHand = report.intake.indicators.length === 0;
    // A picture needs no indicator either: the author chooses it.
    if (byHand && type !== "narrative" && type !== "image") throw new Refusal(m.textOnly);
    await settled();
    // The report is read again in the same turn, so a layout save after it sends the new widget too.
    const made = await inTurn(async () => {
      const added = await addToPage(page.id, { type, by_hand: byHand });
      await redraw(report.id);
      return added;
    });
    if (made.job_id) await follow(made.job_id);
    const id = made.widget.id;
    if ("figures" in source && source.figures) useFigureViews.getState().setView(id, source.figures);
    // The API makes a chart as a line chart. Another style is chosen as the author would, and saved.
    const filled = drawn(id);
    const chart = filled && "api" in filled.content ? (filled.content.api.content as ChartContent | null) : null;
    if ("chart" in source && source.chart && chart && chart.chart_type !== source.chart && chart.allowed_chart_types.includes(source.chart)) {
      change(id, { content: { ...chart, chart_type: source.chart } });
    }
  });
}

/** The elements a widget has now, as PUT /widgets/{id}/elements names them: each by its place. A plain widget is one. */
export function elementsNow(api: ApiWidget): (ElementSlot & { index: number })[] {
  if (api.type !== "combined") return [{ index: 0, type: api.type, beside: false }];
  return ((api.content as CombinedContent | null)?.elements ?? []).map((element, index) => ({
    index,
    type: element.type,
    beside: element.beside ?? false,
  }));
}

/**
 * Puts a new element into a widget (owner request 2026-12-20): above, below, left or right of the element
 * at `at`. A text starts empty and a picture unchosen; an element with data is filled from the widget's
 * indicator. The widget grows for a new row.
 */
export function addElement(widgetId: string, kind: ElementKind, at: number, side: Side): Promise<boolean> {
  return attempt(async () => {
    const { reportId, server, now } = await elementsToChange(widgetId);
    if (isFull(now)) throw new Refusal(messages.element.full(MAX_ELEMENTS));
    const next: ElementSlot[] = placeAt<ElementSlot>(now, apiElement(kind), Math.min(at, now.length - 1), side);
    const local = drawn(widgetId);
    // A widget of several elements keeps a height the author gave it, and grows when it needs more.
    const height = Math.max(server.type === "combined" && local ? widgetHeight(local) : 0, rowsHeight(next.map((slot) => ({ type: elementKindOf(slot), beside: slot.beside ?? false }))));
    await reshape(reportId, server, next, height);
  });
}

/** Saves a widget's elements as they should now be, and its height when given; then follows the job that fills new ones. */
async function reshape(reportId: string, server: ApiWidget, next: ElementSlot[], height?: number) {
  const made = await inTurn(async () => {
    const changed = await changeWidgetElements(server.id, next, server.row_version);
    useCalculations.getState().follow(server.id, next.map((slot) => slot.index), server.type !== "combined");
    if (height !== undefined && changed.widget.layout?.height_px !== height) await setWidgetLayout(server.id, { height_px: height });
    await redraw(reportId);
    return changed;
  });
  if (height !== undefined) useDraftStore.getState().updateWidget(server.id, { height });
  if (made.job_id) await follow(made.job_id);
}

/** The elements of a widget ready to change, or a refusal that says why not. */
async function elementsToChange(widgetId: string) {
  const report = useLive.getState().report;
  if (report?.status !== "draft") throw new Refusal(m.addAfterGenerate);
  await settled();
  const server = known.get(widgetId);
  if (!server?.content || server.state === "generating" || server.state === "planned") throw new Refusal(m.elementNotReady);
  return { reportId: report.id, server, now: elementsNow(server) };
}

/** Moves an element of a widget one place up or down (Properties, owner request 2026-12-20). */
export function moveElement(widgetId: string, at: number, direction: "up" | "down"): Promise<boolean> {
  return attempt(async () => {
    const { reportId, server, now } = await elementsToChange(widgetId);
    await reshape(reportId, server, moved(now, at, direction));
  });
}

/**
 * Gives an element of a widget another look (owner request 2026-12-20). Another chart style or figures
 * view keeps its data and is an edit; another kind of element is a new one in its place, filled by a job.
 */
export function replaceElement(widgetId: string, at: number, kind: ElementKind): Promise<boolean> {
  return attempt(async () => {
    const { reportId, server, now } = await elementsToChange(widgetId);
    const wanted = apiElement(kind);
    if (!now[at]) return;
    const local = drawn(widgetId);
    const api = local && "api" in local.content ? local.content.api : server;
    const content = api.content as CombinedContent | ElementContent;
    // An element that was never filled has no data to keep, so it is made again below.
    const filled = api.type !== "combined" || Boolean((content as CombinedContent).elements[at]?.content);
    if (filled && now[at].type === wanted.type && (wanted.type === "chart" || wanted.type === "kpi")) {
      const patch = wanted.type === "chart" ? { chart_type: wanted.chart_type } : { figures: wanted.figures };
      change(widgetId, {
        content:
          api.type === "combined"
            ? { elements: (content as CombinedContent).elements.map((one, index) => (index === at ? { ...one, content: { ...one.content, ...patch } as ElementContent } : one)) }
            : ({ ...(content as object), ...patch } as ElementContent),
      });
      return;
    }
    // It goes on showing the same indicator.
    const own = server.plan?.elements?.[at]?.indicator;
    const about = own ? { indicator: { database: own.database, id: own.id } } : {};
    const next = now.map((slot, index) => (index === at ? { ...wanted, ...about, beside: slot.beside ?? false } : slot));
    await reshape(reportId, server, next);
  });
}

/** Takes an element out of a widget. The last one stays: the widget itself is removed instead. */
export function removeElement(widgetId: string, at: number): Promise<boolean> {
  return attempt(async () => {
    const { reportId, server, now } = await elementsToChange(widgetId);
    if (now.length < 2) throw new Refusal(messages.element.lastOne);
    await reshape(reportId, server, withoutElement(now, at));
  });
}

/** Adds a widget built from elements at the end of the last page. It shows the report's first indicator. */
export function addStructure(widget: { title: string; elements: ElementKind[]; parts?: WidgetPart[] }): Promise<boolean> {
  return attempt(async () => {
    const problem = structureProblem(widget.elements);
    if (problem) throw new Refusal(messages.widgetBuilder.problems[problem]);
    if (useLive.getState().report?.intake.indicators.length === 0) throw new Refusal(m.textOnly);
    await addAtEnd({
      type: "combined",
      elements: widget.elements.map(apiElement),
      ...(widget.parts ? shownBy(widget.parts) : {}),
      ...(widget.title.trim() ? { title: widget.title.trim() } : {}),
      layout: { height_px: structureHeight(widget.elements) },
    });
  });
}

/** The indicators of the open report by the name the person knows them by, in their order. */
export function indicatorsOfReport(report: ApiReport | null, typed: string): Map<string, IndicatorRef> {
  const named = parseIndicators(typed);
  return new Map((report?.intake.indicators ?? []).map(({ database, id }, at) => [named[at] ?? id, { database, id }] as const));
}

/** The elements of a widget with what each shows, for the open report. */
function shownBy(parts: WidgetPart[]): Pick<AddWidgetInput, "elements" | "indicator"> {
  const known = indicatorsOfReport(useLive.getState().report, useRequestStore.getState().fields.indicators);
  const { indicator, elements } = withIndicators({ id: "", title: "", elements: parts }, known);
  return { elements, ...(indicator ? { indicator } : {}) };
}

/** Adds a widget at the end of the last page and follows the job that fills it. */
async function addAtEnd(input: AddWidgetInput) {
  const report = useLive.getState().report;
  const page = report?.status === "draft" ? pageToAddTo(report) : undefined;
  if (!report || !page) throw new Refusal(m.addAfterGenerate);
  await settled();
  const made = await inTurn(async () => {
    const added = await addToPage(page.id, input);
    await redraw(report.id);
    return added;
  });
  if (made.job_id) await follow(made.job_id);
}

/** Adds a chart of an indicator found in the search, at the end of the last page (owner request 2026-12-30). */
export function addIndicator(indicator: IndicatorRef): Promise<boolean> {
  return attempt(() => addAtEnd({ type: "chart", indicator }));
}

/**
 * Makes the draft on the canvas an organized report (owner request 2026-12-22): puts these sections around its
 * widgets and follows the job that writes them. The ones it has keep their text, unless `rewrite`.
 */
export async function organize(sections: ReportSection[], rewrite: boolean): Promise<boolean> {
  const done = await attempt(async () => {
    const report = useLive.getState().report;
    if (report?.status !== "draft") throw new Refusal(messages.reportSections.dockDraft);
    // What was typed in a section is saved before it moves.
    await settled();
    const made = await inTurn(async () => {
      const saved = await saveSections(report.id, { sections: hasSections(sections) ? sections : [], rewrite });
      if (useLive.getState().report?.id === report.id) show(saved.report);
      return saved;
    });
    if (made.job_id) await follow(made.job_id);
  });
  // The sections are there to be worked with, so nothing waits for the pages to be fitted.
  const id = useLive.getState().report?.id;
  if (done && id) void fitReport(id);
  return done;
}

/** Why the AI model cannot rewrite a widget, or null when it can. It writes text about figures, so a map and a
 *  picture alone have nothing for it to write. */
export function refineRefusal(widget: WidgetModel): string | null {
  if (useLive.getState().report?.status !== "draft") return m.refineDraftOnly;
  if (!("api" in widget.content) || !widget.content.api.content) return m.refineNoData;
  if (sectionOf(widget)?.id === "sources") return m.refineNoText;
  const { type } = widget.content.api;
  return type === "map" || type === "image" ? m.refineNoText : null;
}

/**
 * Asks the AI model to change one widget. It ends with a proposal on the widget: nothing in the widget
 * changes until the author accepts it (R-12).
 */
export function refine(widgetId: string, instruction: string): Promise<boolean> {
  return attempt(async () => {
    // The model reads the widget as the API holds it, so what was typed is saved first.
    await settled();
    const { job_id } = await inTurn(() => assistWidget(widgetId, instruction.trim()));
    await follow(job_id);
  });
}

/** Puts a proposal in place of the widget's own content, or leaves the widget as it is. */
export function answerProposal(proposalId: string, accept: boolean): Promise<boolean> {
  return attempt(async () => {
    const id = useLive.getState().report?.id;
    if (!id) return;
    await settled();
    await inTurn(async () => {
      try {
        await (accept ? acceptProposal(proposalId) : rejectProposal(proposalId));
      } catch (error) {
        if (error instanceof ApiError && error.problem?.type?.endsWith("/stale-write")) throw new Refusal(messages.widget.proposal.stale);
        throw error;
      }
      await redraw(id);
    });
  });
}

/** Reads what the AI model suggested last for the report on the canvas. A failed read shows no list. */
export async function readSuggestions() {
  const report = useLive.getState().report;
  if (report?.status !== "draft") return;
  const suggested = await listSuggestions(report.id).catch(() => null);
  if (suggested && useLive.getState().report?.id === report.id) useLive.setState({ suggested });
}

/** Asks the AI model which widgets are worth adding. It changes nothing in the report, so other work goes on meanwhile. */
export async function suggest() {
  const id = useLive.getState().report?.id;
  if (!id || useLive.getState().suggesting === "running") return;
  // Another report may be open by the time the model answers.
  const set = (next: Partial<LiveState>) => {
    if (useLive.getState().report?.id === id) useLive.setState(next);
  };
  set({ suggesting: "running", notice: null });
  try {
    await settled();
    const { job_id } = await inTurn(() => startSuggestions(id));
    await follow(job_id, true);
    set({ suggested: await listSuggestions(id), suggesting: "done" });
  } catch (error) {
    set({ suggesting: "no", notice: reasonOf(error) });
  }
}

/** Adds a suggested widget at the end of the last page. The list is read again, without it. */
export async function addSuggested({ type, indicator }: Suggestion): Promise<boolean> {
  const added = await attempt(() => addAtEnd({ type, indicator }));
  await readSuggestions();
  return added;
}

export function finalise(): Promise<boolean> {
  return attempt(async () => {
    const id = useLive.getState().report?.id;
    if (!id) return;
    // Every edit is saved first, so the version holds it.
    await settled();
    await inTurn(() => finaliseReport(id));
    await reload();
  });
}

/** Every number with a claim, anywhere in a widget. */
export function marksOf(node: unknown): Mark[] {
  if (Array.isArray(node)) return node.flatMap(marksOf);
  if (!node || typeof node !== "object") return [];
  return "claim" in node && "display" in node ? [node as Mark] : Object.values(node).flatMap(marksOf);
}

/**
 * The numbers of a widget as the API holds them, whatever the author has typed since. Those of one part come
 * first: a block of the text, or the insight. A chart point gives only its number, which is all a text takes.
 */
export function savedMarks(id: string, part?: number | "insight", text?: string): Mark[] {
  const widget = known.get(id);
  if (!widget) return [];
  const blocks = (widget.content as TextContent | null)?.blocks;
  // A paragraph takes the marks of the saved block with its text first, so one typed above it moves nothing.
  const first =
    part === "insight"
      ? widget.insight
      : part === undefined
        ? null
        : (blocks?.find((block) => textOf(block.children) === text) ?? blocks?.[part]);
  return marksOf([first, widget.content, widget.insight]).map(({ claim, display, verified }) => ({
    claim,
    display,
    verified,
  }));
}

/** True for a widget whose numbers all passed the check. A widget the API did not make has none. */
export function allVerified(widget: WidgetModel): boolean {
  if (!("api" in widget.content)) return true;
  const count = widget.content.api.verified;
  return count !== null && count.m > 0 && count.n === count.m;
}

/**
 * The "n of m values verified" summary of a widget's header (R-04), or null when there is none to show.
 * A live widget takes the server's own claims summary as it is; the browser never counts verdicts.
 * A sample widget has no server: once its sample run is done it stands in with a FIXTURE summary in
 * which every value of its sample data passed, matching the "Verified (sample)" badges and the
 * sample flow's version counts (use-flow). Text widgets carry no values and show none.
 */
/** How many rows a stats card shows; the rest are in its table view (Change visual). */
export const STATS_SHOWN = 4;

export function claimsSummary(
  widget: WidgetModel,
  done: boolean,
): { n: number; m: number } | null {
  const content = widget.content;
  if ("api" in content) {
    const count = content.api.verified;
    return count !== null && count.m > 0 ? { n: count.n, m: count.m } : null;
  }
  if (!done || !("data" in content)) return null;
  // A key figure shows only its first row.
  // A stats card shows its first four.
  const shown =
    content.type === "stat"
      ? 1
      : content.type === "stats"
        ? STATS_SHOWN
        : Infinity;
  const m = Math.min(shown, content.data.length);
  return m > 0 ? { n: m, m } : null;
}

/** False for a widget whose failure another try would not change. A widget the API did not make has none. */
export function retryable(widget: WidgetModel): boolean {
  return !("api" in widget.content) || widget.content.api.failure?.retryable !== false;
}

/**
 * Whether the drawer offers Generate: on the outline, while the report generates, and in a draft with a
 * widget that failed and can be tried again. A report is generated once.
 */
export function generateOffered(report: ApiReport | null): boolean {
  if (report?.status === "outline" || report?.status === "generating") return true;
  return (
    report?.status === "draft" &&
    report.pages.some((page) =>
      page.widgets.some(
        (widget) => widget.state === "failed" && widget.failure?.retryable !== false && !removed.has(widget.id)
      )
    )
  );
}

/** from: the calculated figure it was opened from, so there is a way back to it. */
export function openClaim(claimId: string, widgetId: string, from: string | null = null) {
  useLive.setState({ claimId, claimWidget: widgetId, claimFrom: from });
  useEvidenceStore.getState().open(widgetId);
}

export async function evidenceOf(claimId: string, widgetId: string, title: string): Promise<EvidenceRecord> {
  const claim = await getClaim(claimId);
  return {
    widgetId,
    title,
    verdict: "verified",
    value: claim.value,
    unit: claim.unit?.name ?? "",
    indicator: claim.indicator.name,
    economy: claim.economy.name,
    // A calculated figure over several years has the first and the last.
    period: claim.period.replace("/", ` ${messages.statistics.to} `),
    source: claim.calculation ? `${claim.database.name}. ${claim.source.name}` : m.source(claim.database.name, claim.source.name, claim.source.source_row_id),
    retrievedAt: claim.retrieved_at,
    methodology: claim.methodology ?? "",
    url: claim.evidence_url ?? "",
    isFixture: false,
    ...(claim.calculation ? { inputs: claim.calculation.inputs } : {}),
  };
}

/** Changes the API's part of a widget on the canvas. It is sent like any other edit. */
export function change(id: string, next: Partial<ApiWidget>) {
  useDraftStore.setState((state) => ({
    widgets: state.widgets.map((widget) =>
      widget.id === id && "api" in widget.content
        ? { ...widget, content: { ...widget.content, api: { ...widget.content.api, ...next } } }
        : widget
    ),
  }));
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** What the author changed in the content of a widget, or of one element, or null. A text takes its blocks, a
 *  chart its style, a key figure how many it shows, a picture its file, and what shows data its look. The numbers come from data. */
function contentEdit(type: ApiWidget["type"], local: ElementContent | null, server: ElementContent | null): ElementEdit | null {
  if (!local || same(local, server)) return null;
  if (isLooked(type)) {
    const [mine, held] = [local, server ?? {}] as [Partial<ChartContent & KpiContent>, Partial<ChartContent & KpiContent>];
    const look = keptLook(type, mine.look);
    const edit = {
      ...(type === "chart" && mine.chart_type !== held.chart_type ? { chart_type: mine.chart_type } : {}),
      ...(type === "kpi" && mine.figures && mine.figures !== held.figures ? { figures: mine.figures } : {}),
      ...(same(look, keptLook(type, held.look)) ? {} : { look: look ?? null }),
    };
    return Object.keys(edit).length > 0 ? edit : null;
  }
  return type === "narrative" || type === "image" ? (local as TextContent | ImageContent) : null;
}

/** What the author changed in a widget, set against what the API holds. Undefined: off the canvas. */
function editOf(widget: WidgetModel | undefined, server: ApiWidget): WidgetDraftInput {
  const edit: WidgetDraftInput = {};
  if (!widget) {
    // Deleted on the canvas. The API keeps it as hidden, so Undo can bring it back.
    if (server.state !== "hidden") edit.state = "hidden";
    return edit;
  }
  if (!("api" in widget.content)) return edit;
  const local = widget.content.api;
  // The API trims a title and takes up to 200 characters. A title it would refuse is not sent.
  const title = widget.title.trim();
  if (title && title.length <= 200 && title !== server.title) edit.title = title;
  if (widget.hidden !== (server.state === "hidden")) edit.state = widget.hidden ? "hidden" : "draft";
  if (server.type === "combined") {
    const held = (server.content as CombinedContent | null)?.elements ?? [];
    const elements = ((local.content as CombinedContent | null)?.elements ?? []).flatMap((element, index) => {
      const content = held[index] ? contentEdit(element.type, element.content, held[index].content) : null;
      return content ? [{ index, content }] : [];
    });
    if (elements.length > 0) edit.content = { elements };
  } else {
    const content = contentEdit(server.type, local.content as ElementContent | null, server.content as ElementContent | null);
    if (content) edit.content = content;
  }
  // The API holds an emptied insight as null.
  const insight = local.insight?.children ?? [];
  if (!same(insight, server.insight?.children ?? [])) edit.insight = insight.length > 0 ? { children: insight } : null;
  return edit;
}

/** The next computation of a widget to save: one the author placed, changed or took out. Null when the API has them as they are. */
function placingOf(widget: WidgetModel | undefined, server: ApiWidget): { element: string | null; computation: ComputeQuery | null } | null {
  if (!widget || !("api" in widget.content)) return null;
  const [local, held] = [widget.content.api.computations ?? [], server.computations ?? []];
  if (server.type !== "combined") {
    // The one element of a widget needs no name.
    return sameComputation(local[0], held[0]) ? null : { element: null, computation: local[0] ? queryOf(local[0]) : null };
  }
  const of = (list: WidgetComputation[], id: string) => list.find((one) => one.element_id === id);
  const element = [...local, ...held].map((one) => one.element_id).find((id) => !sameComputation(of(local, id), of(held, id)));
  if (element === undefined) return null;
  const now = of(local, element);
  return { element, computation: now ? queryOf(now) : null };
}

/** True while the API holds a widget as the canvas has it. */
const isSaved = (widget: WidgetModel | undefined, server: ApiWidget) =>
  Object.keys(editOf(widget, server)).length === 0 && placingOf(widget, server) === null;

const drawn = (id: string) => useDraftStore.getState().widgets.find((widget) => widget.id === id);

/** A finalised report takes no more edits. The canvas goes back to it and says so. */
function refuse() {
  if (refusing) return;
  refusing = true;
  useLive.setState({ notice: m.closed });
  void reload()
    .catch(() => {})
    .finally(() => {
      refusing = false;
    });
}

/** Takes a widget out of the Undo of the last delete: it is gone for good, or back on the canvas. */
function dropUndo(id: string) {
  const undo = useDraftStore.getState().removed;
  if (!undo?.some((entry) => entry.widget.id === id)) return;
  const left = undo.filter((entry) => entry.widget.id !== id);
  useDraftStore.setState({ removed: left.length > 0 ? left : null });
}

/** Deletes a widget that failed to build, for good: the API hides only a filled widget. Undo does not bring it back. */
function remove(id: string) {
  const reportId = useLive.getState().report?.id;
  if (!reportId) return;
  sending.add(id);
  pending.add(id);
  void inTurn(async () => {
    // Put back by Undo while it waited: nothing is deleted.
    if (drawn(id)) return;
    dropUndo(id);
    // The page is read when the turn comes: a layout save before it can have moved the widget.
    const page = useLive.getState().report?.pages.find((entry) => entry.widgets.some((widget) => widget.id === id));
    try {
      if (page) await deleteWidget(page.id, id);
    } catch (error) {
      if (passes(error)) throw error;
      useLive.setState({ notice: reasonOf(error) });
    }
    const now = await getReport(reportId);
    // Gone from the API, or refused and back on the canvas.
    removed.delete(id);
    pending.delete(id);
    if (useLive.getState().report?.id === reportId) show(now);
  }).then(
    () => {
      sending.delete(id);
      pending.delete(id);
      saveWorked();
    },
    (error) => {
      sending.delete(id);
      if (passes(error) && useLive.getState().report?.id === reportId) saveLater();
      else pending.delete(id);
    }
  );
}

/** Sends the edit of one widget. One call per widget at a time: what is typed meanwhile goes next. */
function push(id: string) {
  const server = known.get(id);
  const report = useLive.getState().report;
  if (!server || !report || sending.has(id)) return;
  const widget = drawn(id);
  if (isSaved(widget, server)) {
    pending.delete(id);
    return;
  }
  if (report.status === "finalised") {
    pending.delete(id);
    refuse();
    return;
  }
  if (report.status === "draft" && !widget && server.state === "failed") {
    pending.add(id);
    if (!later) remove(id);
    return;
  }
  if (report.status === "draft" && widget?.hidden && server.state === "failed") {
    // The API hides only a filled widget, so the toggle goes back and says why.
    useDraftStore.getState().setWidgetHidden(id, false);
    useLive.setState({ notice: m.hideFailed });
    return;
  }
  pending.add(id);
  // It goes out with the others once the API is back.
  if (later) return;
  // The API takes an edit of a filled widget in a draft. Any other edit waits until then.
  const takes = (now: ApiWidget) => now.state === "draft" || now.state === "hidden";
  if (report.status !== "draft" || !takes(server)) return;
  sending.add(id);
  inTurn(() => {
    // The canvas is read when the turn comes, so the call carries the latest edit.
    const now = known.get(id);
    if (!now || !takes(now) || useLive.getState().report?.status !== "draft") return Promise.resolve(null);
    const edit = editOf(drawn(id), now);
    if (Object.keys(edit).length > 0) return saveWidgetDraft(id, edit, now.row_version);
    const placing = placingOf(drawn(id), now);
    return placing ? setWidgetComputation(id, placing.element, placing.computation) : Promise.resolve(null);
  })
    .then((saved) => {
      sending.delete(id);
      met.delete(id);
      if (saved) {
        saveWorked();
        known.set(id, saved);
        // Left out when the widget has none, so the one the canvas held goes.
        if (drawn(id) && isSaved(drawn(id), saved)) change(id, { ...saved, computations: saved.computations });
      }
      push(id);
    })
    .catch(async (error) => {
      // Another report is on the canvas by now, with its own edits.
      if (useLive.getState().report?.id !== report.id) {
        sending.delete(id);
        return;
      }
      if (passes(error)) {
        sending.delete(id);
        saveLater();
        return;
      }
      // Changed elsewhere, as in another tab: the newer copy is read, what the author changed here stays on it,
      // and it is sent again.
      const meetings = (met.get(id) ?? 0) + 1;
      if (isStale(error) && meetings <= MOST_MEETINGS) {
        met.set(id, meetings);
        const read = await reload().then(
          () => true,
          () => false
        );
        sending.delete(id);
        if (!read) return saveLater();
        // The save had arrived though its answer was lost: nothing differs, so there is nothing to say.
        const now = known.get(id);
        if (now && !isSaved(drawn(id), now)) useLive.setState({ notice: m.changedElsewhere });
        push(id);
        return;
      }
      met.delete(id);
      // Refused: the canvas goes back to what the API holds.
      pending.delete(id);
      useLive.setState({ notice: reasonOf(error) });
      await reload().catch(() => {});
      // A deleted widget is back on the canvas, so Undo must not bring it a second time.
      if (drawn(id)) dropUndo(id);
      sending.delete(id);
    });
}

type PageOrder = { id: string; width: ApiWidget["width"] }[];

/**
 * The API page of each part of the canvas, in page order. As few parts as can be share a page, and then
 * as many widgets as can be stay on the page they are on.
 */
function pagesOf(parts: WidgetModel[][], home: Map<string, number>, count: number): number[] {
  if (parts.length === 0) return [];
  // A shared page weighs more than every widget together.
  const shared = parts.reduce((sum, part) => sum + part.length, 1);
  let best: { score: number; taken: number[] }[] = [];
  parts.forEach((part, at) => {
    best = Array.from({ length: count }, (_, page) => {
      let from = at === 0 ? { score: 0, taken: [] as number[] } : null;
      for (let before = 0; at > 0 && before <= page; before += 1) {
        const score = best[before].score - (before === page ? shared : 0);
        if (!from || score > from.score) from = { score, taken: best[before].taken };
      }
      const stays = part.filter((widget) => home.get(widget.id) === page).length;
      return { score: (from?.score ?? 0) + stays, taken: [...(from?.taken ?? []), page] };
    });
  });
  return best.reduce((top, entry) => (entry.score > top.score ? entry : top)).taken;
}

/**
 * The canvas set against the API: cut at its page breaks, each part on an API page (see pagesOf). The
 * next page to save, null when none differs.
 */
/** The canvas cut at its page breaks, and where the widgets of the next page of the API begin: they run on from
 *  the page before with no break, and stay on the page that holds them. */
function partsOf(canvas: WidgetModel[], home: ReadonlyMap<string, number>): WidgetModel[][] {
  const parts: WidgetModel[][] = [];
  let cut = false;
  let at = 0;
  for (const widget of canvas) {
    cut ||= widget.pageBreakBefore === true;
    if (!known.has(widget.id)) continue;
    const page = home.get(widget.id) ?? at;
    if (cut || parts.length === 0 || page > at) parts.push([]);
    at = Math.max(at, page);
    parts[parts.length - 1].push(widget);
    cut = false;
  }
  return parts;
}

/** The page of the API each widget is on, by its place in the report. */
const homesOf = ({ pages }: ApiReport) => new Map(pages.flatMap((page, at) => page.widgets.map((widget) => [widget.id, at] as const)));

/** The least height the API takes for a widget. */
const LEAST_HEIGHT = 100;

/** What the API does not hold yet of how a widget is laid out: a page the author started with it, the order, format
 *  and removal of its parts, or its height on the canvas, as after it was pulled taller. */
function changeToSave(): { id: string; layout: ApiWidgetLayout } | null {
  for (const widget of useDraftStore.getState().widgets) {
    const server = known.get(widget.id);
    if (!server || server.state === "planned" || server.state === "generating") continue;
    const starts = widget.pageBreakBefore === true;
    if (starts !== (server.layout?.page_break_before === true)) return { id: widget.id, layout: { page_break_before: starts || null } };
    const parts = sectionsLayout(widget.sections);
    if (!same(parts, sectionsLayout(sectionsOfLayout(server.layout)))) return { id: widget.id, layout: parts };
    const height = widgetHeight(widget);
    // A short text takes the height of its words, which is measured again each time it is drawn. Under what
    // the API takes it is not sent: the refusal showed as an error on every load of the report.
    if (height < LEAST_HEIGHT) continue;
    if (height !== (server.layout?.height_px ?? heightOf(server))) return { id: widget.id, layout: { height_px: height } };
  }
  return null;
}

/** What the canvas needs saved next (owner request 2026-12-20): a page the API does not have yet, then
 *  the order and widths of a page, then the page breaks and the heights. Null when the API holds the canvas as it is. */
type Arrangement = { page: "new" } | { page: string; widgets: PageOrder } | { change: { id: string; layout: ApiWidgetLayout } };

function nextArrangement(report: ApiReport): Arrangement | null {
  if (report.pages.length === 0) return null;
  if (partsOf(useDraftStore.getState().widgets, homesOf(report)).length > report.pages.length) return { page: "new" };
  const layout = layoutOf(report);
  if (layout) return layout;
  const change = changeToSave();
  return change ? { change } : null;
}

function layoutOf(report: ApiReport): { page: string; widgets: PageOrder } | null {
  const { pages } = report;
  if (pages.length === 0) return null;
  const canvas = useDraftStore.getState().widgets;
  const home = homesOf(report);
  const parts = partsOf(canvas, home);
  const taken = pagesOf(parts, home, pages.length);
  const flow = new Set(parts.flat().map((widget) => widget.id));
  const sizes = new Map(canvas.map((widget) => [widget.id, widget.size]));
  const wanted = pages.map((page, at) => {
    const order: PageOrder = parts
      .flatMap((part, p) => (taken[p] === at ? part : []))
      .map((widget) => ({ id: widget.id, width: widget.size }));
    page.widgets.forEach((widget, place) => {
      if (!flow.has(widget.id)) order.splice(place, 0, { id: widget.id, width: sizes.get(widget.id) ?? widget.width });
    });
    return order;
  });
  // The page a widget moves to is saved first. The API takes the widget off the page it leaves.
  const gains = wanted.findIndex((order, at) => order.some((entry) => home.get(entry.id) !== at));
  const next =
    gains >= 0
      ? gains
      : wanted.findIndex((order, at) => !same(order, pages[at].widgets.map(({ id, width }) => ({ id, width }))));
  if (next < 0) return null;
  // The API wants every widget the page holds. One on its way to another page goes last until that page takes it.
  const leaving = pages[next].widgets
    .filter((widget) => !wanted[next].some((entry) => entry.id === widget.id))
    .map(({ id, width }) => ({ id, width }));
  return { page: pages[next].id, widgets: [...wanted[next], ...leaving] };
}

/** A page the API saved, put into the report: a widget it took from another page leaves that page. */
function pageSaved(saved: ApiPage) {
  const ids = new Set(saved.widgets.map((widget) => widget.id));
  const now = useLive.getState().report;
  if (!now) return;
  const pages = now.pages.map((page) =>
    page.id === saved.id ? saved : { ...page, widgets: page.widgets.filter((widget) => !ids.has(widget.id)) }
  );
  useLive.setState({ report: { ...now, pages } });
  for (const { id, width } of saved.widgets) {
    const widget = known.get(id);
    if (widget) known.set(id, { ...widget, width });
  }
}

/** Saves the pages, the order and the widths, and the heights, where the canvas differs from the API, one at a time. */
function arrange() {
  const report = useLive.getState().report;
  if (!report || arranging) return;
  if (!nextArrangement(report)) {
    keepLayout = false;
    return;
  }
  if (report.status === "finalised") {
    refuse();
    return;
  }
  // The change stays on the canvas until it is saved, also while the report generates and takes no layout.
  keepLayout = true;
  if (later) return;
  if (report.status !== "outline" && report.status !== "draft") return;
  arranging = true;
  let saved = false;
  const step = (): Promise<void> =>
    inTurn(async () => {
      const now = useLive.getState().report;
      const next = now && (now.status === "outline" || now.status === "draft") ? nextArrangement(now) : null;
      if (!now || !next) return false;
      if ("change" in next) {
        // It is layout: it makes no new version of the widget.
        const { id, layout } = next.change;
        await setWidgetLayout(id, layout);
        const server = known.get(id);
        if (server) known.set(id, { ...server, layout: { ...server.layout, ...layout } });
      } else if (next.page === "new") {
        // Widgets carried past the last page: the API gets a page for them, after the last page of widgets. The
        // closing sections stay behind it, and the contents name both pages as one part.
        const at = now.pages.findLastIndex(isFindingsPage) + 1;
        const behind = at > 0 ? now.pages[at] : undefined;
        const last = behind ? now.pages[at - 1] : now.pages[now.pages.length - 1];
        const title = behind ? last.title : m.pageTitle(now.pages.length + 1);
        const page = await addReportPage(now.id, { title, columns: last?.columns ?? 2, ...(behind ? { before: behind.id } : {}) });
        useLive.setState({ report: { ...now, pages: now.pages.toSpliced(behind ? at : now.pages.length, 0, { ...page, widgets: [] }) } });
      } else if ("widgets" in next) {
        pageSaved(await patchPageLayout(next.page, { widgets: next.widgets }));
      }
      return true;
    }).then((sent) => {
      if (!sent) return;
      saved = true;
      return step();
    });
  // Then the report is loaded again, so every page is as the API holds it.
  step()
    .then(() => (saved ? reload() : undefined))
    .then(
      () => {
        arranging = false;
        keepLayout = false;
        if (saved) saveWorked();
        arrange();
      },
      async (error: unknown) => {
        if (passes(error) && useLive.getState().report?.id === report.id) {
          arranging = false;
          saveLater();
          return;
        }
        // Refused: the canvas goes back to what the API holds.
        keepLayout = false;
        useLive.setState({ notice: reasonOf(error) });
        await reload().catch(() => {});
        arranging = false;
      }
    );
}

/** Clears the canvas if it holds this report, as when the report was deleted (D5). */
export async function closeReport(id: string): Promise<void> {
  dropParked(id);
  if (useLive.getState().report?.id !== id && kept() !== id) return;
  // The report is deleted, so an edit that cannot be saved no longer counts.
  await settled().catch(() => {});
  forget();
}

/** Forgets the report on the canvas and all that goes with it. */
function forget() {
  known.clear();
  removed.clear();
  sending.clear();
  forgetSaves();
  shownId = null;
  keep(null);
  useLive.setState(useLive.getInitialState());
  useDraftStore.setState(useDraftStore.getInitialState());
  useRequestStore.setState(useRequestStore.getInitialState());
  useViewStore.setState({ editingId: null, selectedId: null, selectedPage: null });
  useGenerationStore.getState().clear();
  useEvidenceStore.getState().close();
}

if (LIVE && typeof window !== "undefined") {
  window.addEventListener("online", () => {
    if (later) saveNow();
  });
  // Closing or reloading the page asks first while an edit is not saved.
  window.addEventListener("beforeunload", (event) => {
    if (later || sending.size > 0 || arranging) event.preventDefault();
  });
}

if (LIVE) {
  useDraftStore.subscribe((state) => {
    const ids = new Set(state.widgets.map((widget) => widget.id));
    for (const id of known.keys()) {
      if (ids.has(id)) removed.delete(id);
      else removed.add(id);
      push(id);
    }
    arrange();
  });
  useEvidenceStore.subscribe((state) => {
    if (!state.openWidgetId && useLive.getState().claimId) useLive.setState({ claimId: null, claimFrom: null });
  });
  // Another person signing in on this tab starts afresh: the report on the canvas is not theirs.
  let person: string | null = null;
  useSessionStore.subscribe((state) => {
    const id = state.user?.id;
    if (!id || id === person) return;
    if (person !== null) forget();
    person = id;
  });
}
