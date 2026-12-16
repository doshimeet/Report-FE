// The editor's connection to the API: the actions, a report turned into the editor's own widgets, and
// each edit sent back. The calls go through atlas/services. Switched on when every service the editor
// calls is live (see mode.ts).

import { create } from "zustand";

import type { EvidenceRecord } from "@/atlas/domain/evidence";
import type { RunStage } from "@/atlas/domain/generation";
import { EMPTY_REQUEST, type RequestFields } from "@/atlas/domain/request";
import { WIDGET_GAP, WIDGET_HEIGHT, type WidgetModel } from "@/atlas/domain/widget";
import { studioOf } from "@/atlas/domain/studio-widget";
import { EMPTY_TAGS, newAnatomy } from "@/atlas/domain/widget-anatomy";
import { messages } from "@/atlas/platform/messages";
import {
  ApiError,
  addPage,
  addWidget as addToPage,
  createReport as storeReport,
  deleteWidget,
  downloadExport,
  finalise as finaliseReport,
  generateReport,
  getClaim,
  getPersonas,
  getReport,
  moveWidgetToSection,
  patchPageLayout,
  planReport,
  regenerateWidget,
  resolveEconomyNames,
  resolveIndicatorNames,
  saveOutline,
  saveWidgetDraft,
  startExport,
  subscribeJobEvents,
} from "@/atlas/services";
import type {
  ApiJob,
  ApiPage,
  ApiReport,
  ApiType,
  ApiWidget,
  ChartContent,
  Mark,
  TextContent,
  WidgetDraftInput,
  NewReportInput,
  AddWidgetInput,
} from "@/atlas/services";
import { storeGuidedReport } from "@/atlas/services/guided";
import { createBlankReport } from "@/atlas/services/reports";
import { useDraftStore } from "@/atlas/state/draft-store";
import { useEvidenceStore } from "@/atlas/state/evidence-store";
import { useGenerationStore } from "@/atlas/state/generation-store";
import { useRequestStore } from "@/atlas/state/request-store";
import { useSessionStore } from "@/atlas/state/session-store";
import { useViewStore } from "@/atlas/state/view-store";

import { LIVE } from "./mode";
import { textOf } from "./text";

export { LIVE };
const m = messages.live;
type DataApiType = Exclude<ApiType, "studio">;
export const API_TYPES: readonly DataApiType[] = ["narrative", "kpi", "chart", "table"];
export const isApiType = (kind: string): kind is DataApiType => (API_TYPES as readonly string[]).includes(kind);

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
  busy: boolean;
}

export const useLive = create<LiveState>()(() => ({
  report: null,
  notice: null,
  waiting: false,
  claimId: null,
  busy: false,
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

/** Resolves once no write waits or runs and the canvas has no edit left to send. */
async function settled() {
  for (;;) {
    const last = writes;
    await last;
    if (last !== writes) continue;
    if (sending.size === 0 && !arranging) return;
    await new Promise((done) => setTimeout(done, 100));
  }
}

/** An error whose message is a catalogue text already: what the editor refuses, or why a job failed. */
class Refusal extends Error {}

const problems: Partial<Record<string, string>> = m.problems;

/** What went wrong, as the catalogue says it (R-33), with the reference that finds it in the logs. */
function reasonOf(error: unknown): string {
  if (error instanceof Refusal) return error.message;
  if (!(error instanceof ApiError)) return m.errors.unexpected;
  const type = error.problem?.type?.split("/").pop();
  const text = (type && problems[type]) || m.errors[error.kind];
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

function toModel(api: ApiWidget, index: number, startsPage: boolean): WidgetModel {
  const { plan } = api;
  return {
    id: api.id,
    position: { x: 40, y: 40 + index * (WIDGET_HEIGHT + WIDGET_GAP) },
    size: api.width,
    title: api.title,
    // Until the data is there, the plan says what the widget will show.
    description:
      api.content === null && plan
        ? m.plan(
            plan.indicator.name ?? plan.indicator.id,
            plan.economies.join(", "),
            plan.period.from,
            plan.period.to
          )
        : "",
    citation: api.source_line ?? "",
    content: { kind: api.type === "studio" ? (api.content as import("@/atlas/domain/studio-widget").StudioContent).kind : api.type, api },
    isSample: false,
    hidden: api.state === "hidden",
    // No data yet: the editor shows it as a proposed widget.
    proposed: api.content === null,
    // The anatomy (design 6.3). The API returns no widget version, creator, reviewer or data
    // version yet, so those stay null (R-39). A widget with a plan was generated from a source; one
    // without is a text written by hand.
    anatomy: newAnatomy({
      authorship: plan ? "generated" : "user-authored",
      createdBy: null,
      createdAt: null,
      tags: plan
        ? { topics: [], economies: plan.economies, indicators: [plan.indicator.name ?? plan.indicator.id] }
        : EMPTY_TAGS,
    }),
    ...(startsPage ? { pageBreakBefore: true } : {}),
  };
}

function stageOf(state: ApiWidget["state"], stage?: "claims" | "write" | null): RunStage | null {
  if (state === "hidden") return null;
  if (state === "planned") return "queued";
  if (state === "generating") return stage === "write" ? "writing" : "loading";
  return state === "failed" ? "failed" : "done";
}

/** Puts a report from the API on the canvas. A job gives the step each widget is at. */
function show(report: ApiReport, job?: ApiJob) {
  const canvas = useDraftStore.getState().widgets;
  const onCanvas = new Map(canvas.map((widget) => [widget.id, widget]));
  const again = report.id === shownId;
  // Edits are kept only while the report takes them. A finalised report is drawn as the API holds it.
  const open = again && report.status !== "finalised";
  const before = new Map(known);
  known.clear();
  for (const page of report.pages) for (const widget of page.widgets) known.set(widget.id, widget);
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
  let models = report.pages
    .flatMap((page, pageIndex) => {
      const widgets = page.widgets.filter((widget) => !off(widget));
      const parent = widgets.find((widget) => widget.type === "studio" &&
        (widget.content as import("@/atlas/domain/studio-widget").StudioContent | null)?.kind === "container");
      return widgets.map((widget) => ({ widget, first: pageIndex > 0 && widget.id === (parent ?? widgets[0])?.id }));
    })
    .map(({ widget, first }, index) => {
      // The first widget on show of each page starts it.
      const model = toModel(widget, index, first);
      const local = onCanvas.get(widget.id);
      if (!local || !again) return model;
      // What the API does not store stays as it is on the canvas: where a widget sits, and its own size.
      const kept: WidgetModel = { ...model, position: local.position, width: local.width, height: local.height };
      if (!open) return kept;
      kept.placement = local.placement;
      if (keepLayout) {
        kept.size = local.size;
        kept.pageBreakBefore = local.pageBreakBefore;
      }
      // A title typed with a space around it, which the API trims.
      if (local.title.trim() === widget.title) kept.title = local.title;
      // An edit the API has not taken yet stays: each field the author changed since the API's last copy.
      const old = before.get(widget.id);
      if (old && pending.has(widget.id) && "api" in local.content) {
        const mine = local.content.api;
        if (local.title !== old.title) kept.title = local.title;
        if (local.hidden !== (old.state === "hidden")) kept.hidden = local.hidden;
        kept.content = {
          kind: local.content.kind,
          api: {
            ...widget,
            content: same(mine.content, old.content) ? widget.content : mine.content,
            insight: same(mine.insight?.children, old.insight?.children) ? widget.insight : mine.insight,
          },
        };
      }
      return kept;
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
  useGenerationStore.setState({ stages });
  // A new report starts a new canvas, with nothing open or selected. A reload keeps its blank pages and its
  // page layout.
  if (!again) {
    useDraftStore.getState().loadWidgets(models);
    useViewStore.setState({ editingId: null, selectedId: null, selectedPage: null });
  } else useDraftStore.setState({ widgets: models });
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
function follow(jobId: string, quiet = false, watchReport = true): Promise<void> {
  const reportId = watchReport ? useLive.getState().report?.id : undefined;
  return new Promise((resolve, reject) => {
    let seen = "";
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
            open();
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

/** The names typed in a field. Indicator names often hold a comma, so they are split on semicolons only. */
const list = (text: string, between = /[,;]/) =>
  text
    .split(between)
    .map((part) => part.trim())
    .filter(Boolean);

const CODE = /^[A-Z]{3}$/;

/** Stores the request as a report and has it planned. Names are looked up, since the API takes codes. */
export function createReport(fields: RequestFields): Promise<boolean> {
  return attempt(async () => {
    const years = (fields.period.match(/\d{4}/g) ?? []).map(Number).sort();
    if (years.length === 0) throw new Refusal(m.periodYears);
    const parts = list(fields.economies);
    if (parts.length === 0) throw new Refusal(m.noEconomies);
    const economies: string[] = [];
    for (let at = 0; at < parts.length; at += 1) {
      const name = parts[at];
      const next = parts[at + 1];
      // A World Bank name can hold a comma, as "Korea, Rep." does. A part is first tried with the next one,
      // and only an economy of exactly that name is taken. That try is a guess, so its failure stops nothing.
      const joined = next && !CODE.test(name) && !CODE.test(next) ? `${name}, ${next}` : null;
      const exact = joined
        ? (await resolveEconomyNames(joined).catch(() => null))?.find(
            (match) => match.name.toLowerCase() === joined.toLowerCase()
          )
        : undefined;
      if (exact) at += 1;
      // A code such as KEN is taken as it is.
      const code = exact?.code ?? (CODE.test(name) ? name : (await resolveEconomyNames(name))[0]?.code);
      if (!code) throw new Refusal(m.noEconomy(name));
      // The API takes each economy once.
      if (!economies.includes(code)) economies.push(code);
    }
    // The API takes a comparative analysis with two economies or more.
    if (fields.reportTypeId === "comparative-analysis" && economies.length < 2) throw new Refusal(m.twoEconomies);
    const indicators: { database: string; id: string }[] = [];
    for (const name of list(fields.indicators, /;/)) {
      // The words before a bracket are searched, without commas: Data360 finds nothing for a search with a
      // comma in it. A match with exactly the typed name wins.
      const q = name.split("(")[0].replace(/,/g, " ").replace(/\s+/g, " ").trim();
      const matches = await resolveIndicatorNames(q, economies[0]);
      const match =
        matches.find((entry) => entry.name.toLowerCase() === name.toLowerCase()) ??
        matches.find((entry) => entry.available) ??
        matches[0];
      if (!match) throw new Refusal(m.noIndicator(name));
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
    const report = await inTurn(() =>
      storeReport({
        intake: {
          request: fields.request,
          mode: "guided",
          report_type:
            fields.reportTypeId === "from-scratch" ? "scratch" : fields.reportTypeId.replace(/-/g, "_"),
          persona: { id: persona.id, version: persona.version },
          audience: fields.audience || persona.audience,
          tone: tone || persona.tone,
          length: length || persona.length,
          economies,
          indicators,
          period: { from: years[0], to: years[years.length - 1] },
        },
      })
    );
    keep(report.id);
    removed.clear();
    pending.clear();
    useLive.setState({ report });
    const { job_id } = await inTurn(() => planReport(report.id));
    await follow(job_id);
    useViewStore.getState().setLayoutMode("multi");
  });
}

/** Open a confirmed guided outline only after its plan job completes. */
export function createGuidedReport(input: NewReportInput, fields: RequestFields, key: string): Promise<boolean> {
  return attempt(async () => {
    const { report_id, job_id } = await storeGuidedReport(input, key);
    await follow(job_id, true, false);
    const report = await getReport(report_id);
    keep(report.id);
    removed.clear();
    pending.clear();
    useRequestStore.setState({ created: true, fields });
    show(report);
    useViewStore.getState().setLayoutMode("multi");
  });
}

export function openBlankReport(): Promise<boolean> {
  return attempt(async () => {
    const report = await inTurn(createBlankReport);
    keep(report.id);
    removed.clear();
    pending.clear();
    useRequestStore.setState({ created: true, fields: { ...EMPTY_REQUEST, request: report.title, reportTypeId: "from-scratch" } });
    show(report);
    useViewStore.getState().setLayoutMode("multi");
  });
}

/** Brings back the report that was on the canvas before the page was loaded again. */
export async function resume(): Promise<boolean> {
  const id = kept();
  if (!id || useLive.getState().report || useLive.getState().busy) return false;
  // Busy meanwhile, so the form that opens by itself on a reload says that work is going on.
  useLive.setState({ busy: true });
  try {
    const report = await getReport(id);
    const { intake } = report;
    // The form takes indicators by name. The plan of a widget gives the name of its indicator.
    const names = new Map(
      report.pages
        .flatMap((page) => page.widgets)
        .flatMap((widget) => (widget.plan ? [[widget.plan.indicator.id, widget.plan.indicator.name] as const] : []))
    );
    useRequestStore.setState({
      created: true,
      fields: {
        request: intake.request,
        reportTypeId:
          intake.report_type === "scratch" ? "from-scratch" : intake.report_type.replace(/_/g, "-"),
        personaId: intake.persona.id.replace(/_/g, "-"),
        audience: intake.audience,
        toneLength: `${intake.tone}, ${intake.length}`,
        economies: intake.economies.join(", "),
        indicators: intake.indicators.map((indicator) => names.get(indicator.id) ?? indicator.id).join("; "),
        period: intake.economies.length ? `${intake.period.from} to ${intake.period.to}` : "",
        // The intake has no sources or external flag yet (not in the contract), so the choices
        // made in this browser are kept.
        sources: useRequestStore.getState().fields.sources ?? [],
        externalPublishing: useRequestStore.getState().fields.externalPublishing ?? false,
      },
    });
    show(report);
    useViewStore.getState().setLayoutMode("multi");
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

export type WidgetInsertTarget =
  | { kind: "section"; id: string }
  | { kind: "page"; afterId?: string; blank: boolean };

export function addConfiguredWidget(input: AddWidgetInput, target?: WidgetInsertTarget): Promise<boolean> {
  return attempt(async () => {
    await settled();
    const made = await inTurn(async () => {
      const report = useLive.getState().report;
      if (!report || (report.status !== "draft" && report.status !== "outline")) throw new Refusal(m.addNeedsReport);
      const byHand = input.by_hand ?? (input.type === "narrative" && !report.intake.indicators.length);
      if (input.type !== "narrative" && input.type !== "studio" && !input.indicator && !report.intake.indicators.length) throw new Refusal(m.textOnly);

      const sections = useDraftStore.getState().widgets.filter((widget) => !widget.hidden && studioOf(widget)?.kind === "container");
      const lastPage = report.pages.at(-1);
      const anchor = target?.kind === "section" ? target.id : target?.afterId;
      const page = anchor ? report.pages.find((entry) => entry.widgets.some(({ id }) => id === anchor)) : lastPage;
      const section = target?.kind === "section" ? sections.find(({ id }) => id === target.id)
        : !target ? sections.findLast(({ id }) => page?.widgets.some((widget) => widget.id === id)) : undefined;
      if (!page || (target?.kind === "section" && !section)) throw new Refusal(m.addTargetMissing);
      const isSectionContent = !["container", "view-switcher", "page-break"].includes(input.studio?.kind ?? "");
      const sectionId = isSectionContent ? section?.id : undefined;
      let pageId = page.id;
      if (target?.kind === "page" && target.blank && page.widgets.length > 0) {
        pageId = (await addPage(report.id)).id;
        await redraw(report.id);
      }

      const added = await addToPage(pageId, {
        ...input, section_id: sectionId, after_widget_id: sectionId ? undefined : anchor,
        by_hand: byHand, add_to_outline: true,
      }).catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 422) {
          const fields = error.problem?.errors;
          if (Array.isArray(fields) && typeof fields[0]?.message === "string") throw new Refusal(fields[0].message);
        }
        throw error;
      });
      await redraw(report.id);
      const view = useViewStore.getState();
      view.select(added.widget.id);
      view.requestReveal(sectionId ?? added.widget.id);
      return added;
    });
    if (made.job_id) await follow(made.job_id);
  });
}

export function moveToSection(id: string, sectionId: string | null, beforeId?: string): Promise<boolean> {
  return attempt(async () => {
    await settled();
    await inTurn(async () => {
      const report = await moveWidgetToSection(id, sectionId, beforeId);
      const state = useDraftStore.getState();
      const changed = new Set([id, sectionId, ...state.widgets.filter((widget) => studioOf(widget)?.targets?.includes(id)).map(({ id }) => id)]);
      // A section changes height as its children move. Let the surrounding sections flow with it.
      useDraftStore.setState({ widgets: state.widgets.map((widget) => (changed.has(widget.id) || studioOf(widget)?.kind === "container")
        ? { ...widget, placement: undefined } : widget) });
      show(report);
      useViewStore.getState().select(id);
    });
  });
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

/** Has the PDF of the finalised version made and saves it. */
export function downloadPdf(): Promise<boolean> {
  return attempt(async () => {
    const report = useLive.getState().report;
    if (!report?.current_version) return;
    const version = report.current_version.id;
    const made = await inTurn(() => startExport(version));
    await follow(made.job_id, true);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await downloadExport(made.export_id));
    link.download = `${report.title}.pdf`;
    link.click();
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
    content.kind === "stat"
      ? 1
      : content.kind === "stats"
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

export function openClaim(claimId: string, widgetId: string) {
  useLive.setState({ claimId });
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
    period: claim.period,
    source: m.source(claim.database.name, claim.source.name, claim.source.source_row_id),
    retrievedAt: claim.retrieved_at,
    methodology: claim.methodology ?? "",
    url: claim.evidence_url ?? "",
    isFixture: false,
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
  // A text takes its blocks, a chart its chart type. The numbers of the others come from data.
  if (server.type === "chart") {
    const chosen = (local.content as ChartContent | null)?.chart_type;
    if (chosen && chosen !== (server.content as ChartContent | null)?.chart_type) edit.content = { chart_type: chosen };
  } else if ((server.type === "narrative" || server.type === "studio") && local.content && !same(local.content, server.content)) {
    edit.content = local.content as TextContent | import("@/atlas/domain/studio-widget").StudioContent;
  }
  // The API holds an emptied insight as null.
  const insight = local.insight?.children ?? [];
  if (!same(insight, server.insight?.children ?? [])) edit.insight = insight.length > 0 ? { children: insight } : null;
  return edit;
}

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
      useLive.setState({ notice: reasonOf(error) });
    }
    const now = await getReport(reportId);
    // Gone from the API, or refused and back on the canvas.
    removed.delete(id);
    pending.delete(id);
    if (useLive.getState().report?.id === reportId) show(now);
  })
    .catch(() => {})
    .finally(() => {
      sending.delete(id);
      pending.delete(id);
    });
}

/** Sends the edit of one widget. One call per widget at a time: what is typed meanwhile goes next. */
function push(id: string) {
  const server = known.get(id);
  const report = useLive.getState().report;
  if (!server || !report || sending.has(id)) return;
  const widget = drawn(id);
  if (Object.keys(editOf(widget, server)).length === 0) {
    pending.delete(id);
    return;
  }
  if (report.status === "finalised") {
    pending.delete(id);
    refuse();
    return;
  }
  if (report.status === "draft" && !widget && server.state === "failed") {
    remove(id);
    return;
  }
  if (report.status === "draft" && widget?.hidden && server.state === "failed") {
    // The API hides only a filled widget, so the toggle goes back and says why.
    useDraftStore.getState().setWidgetHidden(id, false);
    useLive.setState({ notice: m.hideFailed });
    return;
  }
  pending.add(id);
  // A hand-written block is editable as soon as it is on the outline.
  const takes = (now: ApiWidget) => {
    const status = useLive.getState().report?.status;
    return (now.state === "draft" || now.state === "hidden") &&
      (status === "draft" || (status === "outline" && (now.type === "narrative" || now.type === "studio") && now.plan === null));
  };
  if (!takes(server)) return;
  sending.add(id);
  inTurn(() => {
    // The canvas is read when the turn comes, so the call carries the latest edit.
    const now = known.get(id);
    const edit = now && takes(now) ? editOf(drawn(id), now) : {};
    return now && Object.keys(edit).length > 0 ? saveWidgetDraft(id, edit, now.row_version) : Promise.resolve(null);
  })
    .then((saved) => {
      sending.delete(id);
      if (saved) {
        known.set(id, saved);
        if (drawn(id) && Object.keys(editOf(drawn(id), saved)).length === 0) change(id, saved);
      }
      push(id);
    })
    .catch(async (error) => {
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
 * The canvas set against the API: cut at its page breaks, each part on an API page (see pagesOf). A widget
 * placed by hand keeps its page and its place there. The next page to save, null when none differs.
 */
function layoutOf(report: ApiReport): { page: string; widgets: PageOrder } | null {
  const { pages } = report;
  if (pages.length === 0) return null;
  const canvas = useDraftStore.getState().widgets;
  const parts: WidgetModel[][] = [];
  let cut = false;
  for (const widget of canvas) {
    cut ||= widget.pageBreakBefore === true;
    if (widget.placement || !known.has(widget.id)) continue;
    if (cut || parts.length === 0) parts.push([]);
    parts[parts.length - 1].push(widget);
    cut = false;
  }
  const home = new Map(pages.flatMap((page, at) => page.widgets.map((widget) => [widget.id, at] as const)));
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

/** Saves the order and the widths of the pages where the canvas differs from the API, one page at a time. */
function arrange() {
  const report = useLive.getState().report;
  if (!report || arranging) return;
  if (!layoutOf(report)) {
    keepLayout = false;
    return;
  }
  if (report.status === "finalised") {
    refuse();
    return;
  }
  // The change stays on the canvas until it is saved, also while the report generates and takes no layout.
  keepLayout = true;
  if (report.status !== "outline" && report.status !== "draft") return;
  arranging = true;
  let saved = false;
  const step = (): Promise<void> =>
    inTurn(async () => {
      const now = useLive.getState().report;
      const next = now && (now.status === "outline" || now.status === "draft") ? layoutOf(now) : null;
      if (!next) return false;
      pageSaved(await patchPageLayout(next.page, { widgets: next.widgets }));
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
        arrange();
      },
      async (error: unknown) => {
        // Refused: the canvas goes back to what the API holds.
        keepLayout = false;
        useLive.setState({ notice: reasonOf(error) });
        await reload().catch(() => {});
        arranging = false;
      }
    );
}

/** Forgets the report on the canvas and all that goes with it. */
function forget() {
  known.clear();
  removed.clear();
  sending.clear();
  pending.clear();
  shownId = null;
  keep(null);
  useLive.setState(useLive.getInitialState());
  useDraftStore.setState(useDraftStore.getInitialState());
  useRequestStore.setState(useRequestStore.getInitialState());
  useViewStore.setState({ editingId: null, selectedId: null, selectedPage: null });
  useGenerationStore.getState().clear();
  useEvidenceStore.getState().close();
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
    if (!state.openWidgetId && useLive.getState().claimId) useLive.setState({ claimId: null });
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
