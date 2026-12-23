import { useEffect, useState, type CSSProperties } from "react";
import { cn } from "cn";

import type { RunStage } from "@/development-dataworkbench/domain/generation";
import { currentStep, phasesOf, type Phase, type PhaseId } from "@/development-dataworkbench/domain/generation-steps";
import { placedSize, structurePages } from "@/development-dataworkbench/domain/structure-layout";
import { sectionPicture, widgetPicture, type Square } from "@/development-dataworkbench/domain/page-picture";
import { aroundFindings, type ReportSection } from "@/development-dataworkbench/domain/report-sections";
import { getPageTemplate } from "@/development-dataworkbench/domain/page-template";
import { indicatorsOf, kindsOf } from "@/development-dataworkbench/domain/widget-structure";
import { TemplateDiagram } from "@/development-dataworkbench/features/editor/PageTemplatePanel";
import { StepMark } from "@/development-dataworkbench/features/generation/StepLog";
import { sectionTitle } from "@/development-dataworkbench/features/sections/SectionChooser";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { PagePlan } from "@/development-dataworkbench/state/request-store";
import { useGenerationStore } from "@/development-dataworkbench/state/generation-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

import { useLive } from "./backend";
import { JOIN_MS, PageSquares, type PartState } from "./PageSquares";
import styles from "./generation.module.css";
import { stepWords } from "./step-words";

const m = messages.live.building;

/** What came of a phase, or what it is doing. */
function detailOf(phase: Phase, widgets: number, ready: number): string {
  const { steps } = phase;
  const now = currentStep(steps);
  const sum = (list: typeof steps) => list.reduce((total, step) => total + (step.count ?? 0), 0);
  const details: Record<PhaseId, () => string> = {
    read: () => (phase.state === "done" ? "" : m.reading),
    plan: () => (phase.state === "done" ? messages.layout.widgets(steps.findLast((step) => step.count !== null)?.count ?? widgets) : m.planning),
    data: () => {
      if (phase.state === "done") return m.fetched(steps.length, sum(steps.filter((step) => step.tool === "data360_get_data")));
      const words = now && stepWords(now);
      return words ? [words.action, words.subject].filter(Boolean).join(": ") : "";
    },
    build: () => (phase.state === "done" ? messages.layout.widgets(widgets) : m.ready(ready, widgets)),
    write: () => m.writtenBy[steps.some((step) => step.by === "model") ? "model" : "rules"],
    check: () => (phase.state === "done" ? m.checked(sum(steps)) : m.checking),
  };
  return phase.state === "waiting" ? "" : details[phase.id]();
}

/** One page of the report being made: its picture, and what each of its parts is doing. */
interface MadePage {
  squares: Square[];
  parts: { name: string; state: PartState }[];
}

const stateOf = (stage: RunStage | null | undefined): PartState =>
  stage === "done" ? "done" : stage === "failed" ? "failed" : stage === "loading" || stage === "writing" ? "making" : "waiting";

/** The pages as they will be: the opening sections, the widgets, and the closing sections. */
function picturesOf(plan: PagePlan): { squares: Square[]; parts: { name: string; widget?: number; section?: string }[] }[] {
  const { before, after } = aroundFindings(plan.sections ?? []);
  const sections = (list: ReportSection[]) =>
    list.length > 0 ? [{ squares: sectionPicture(list.length), parts: list.map((one) => ({ name: sectionTitle(one), section: one.id })) }] : [];
  const widgets = plan.widgets ?? [];
  const body = plan.widgets
    ? structurePages(widgets, plan).map((page) => ({
        squares: widgetPicture(page.map((widget) => ({ kinds: kindsOf(widget), size: placedSize(widget, plan).size }))),
        parts: page.map((widget) => ({ name: widget.title.trim() || indicatorsOf(widget).join(", "), widget: widgets.indexOf(widget) })),
      }))
    : [];
  return [...sections(before), ...body, ...sections(after)];
}

/** The report's pages in squares. At the end they come together into one report. */
function PageAssembly({ pages, joining, freeform }: { pages: MadePage[]; joining: boolean; freeform?: boolean }) {
  return (
    <ol aria-label={m.widgets} className={cn("flex flex-wrap justify-center gap-5", styles.pages, joining && styles.joining)}>
      {pages.map((page, number) => (
        <li key={number} className="flex w-36 min-w-0 flex-col gap-2 @4xl:w-44" style={{ "--from-middle": number - (pages.length - 1) / 2 } as CSSProperties}>
          <div className="rounded-[4px] border border-line bg-card p-2 shadow-sm">
            <PageSquares squares={page.squares} states={page.parts.map(({ state }) => state)} joining={joining} />
          </div>
          <ul className="sr-only">
            {page.parts.map(({ name, state }, at) => (
              <li key={at}>
                {name}: {m.states[state === "making" ? "running" : state]}
              </li>
            ))}
          </ul>
          {freeform ? null : <p className={cn("text-center text-xs text-ink-muted transition-opacity", joining && "opacity-0")}>{messages.chatPage.report.page(number + 1, pages.length)}</p>}
        </li>
      ))}
    </ol>
  );
}

/** The step at hand: nine small squares with a wave over them. */
function WaveMark() {
  return (
    <span aria-hidden className="grid grid-cols-3 gap-[2px]">
      {Array.from({ length: 9 }, (_, at) => (
        <span key={at} className={cn("size-[5px] rounded-[1px] bg-chosen", styles.wave)} style={{ animationDelay: `${((at % 3) + Math.floor(at / 3)) * 130}ms` }} />
      ))}
    </span>
  );
}

/** How long the joined report shows before the canvas does. PROPOSED (R-35). */
const HOLD_MS = 450;

// What a guided report shows while the API makes it (owner requests 2026-12-14 and 21): the phases of the
// work, each with what came of it, beside the report's pages in small squares: a wave passes over what is being
// made, and once the report is there the squares and the pages close up into one (owner request 2026-12-22). The
// phases and counts are those of the steps the API recorded, with or without an AI model; each call is
// listed in the chat beside the canvas. The canvas stays covered until the report is finished, so no
// half-filled page shows behind it. Polite status (R-19); motion stops when less of it is asked for (R-20).
export function GenerationOverlay() {
  const current = useLive((state) => state.building);
  // The last picture stays for a moment once the report is there, while its squares join.
  const [building, setBuilding] = useState(current);
  if (current && current !== building) setBuilding(current);
  const report = useLive((state) => state.report);
  const stages = useGenerationStore((state) => state.stages);
  const request = useRequestStore((state) => state.fields.request);
  const complete = building !== null && current === null;
  const finished = report?.status === "draft";
  useEffect(() => {
    if (!complete) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setBuilding(null), still || !finished ? 0 : JOIN_MS + HOLD_MS);
    return () => clearTimeout(timer);
  }, [complete, finished]);
  if (!building || (complete && !finished)) return null;
  const joining = complete;
  const { plan } = building;
  const made = building.phase === "generating" ? (report?.pages.flatMap((page) => page.widgets) ?? []) : [];
  // The sections are written once the widgets are there. The pages drawn are those of the widgets.
  const ids = made.filter((widget) => !widget.section).map((widget) => widget.id);
  const isOver = (id: string) => stages[id] === "done" || stages[id] === "failed";
  const total = ids.length || plan.widgets?.length || 0;
  const ready = ids.filter(isOver).length;
  const phases = phasesOf(building.steps);
  const pages = picturesOf(plan).map(({ squares, parts }) => ({
    squares,
    parts: parts.map(({ name, widget, section }) => {
      const id = section ? made.find((one) => one.section?.id === section)?.id : widget === undefined ? undefined : ids[widget];
      return { name, state: joining ? ("done" as const) : stateOf(id ? stages[id] : null) };
    }),
  }));
  return (
    <div data-print-hide className={cn("@container absolute inset-0 z-20 overflow-y-auto bg-page", joining && styles.leaving)}>
      <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center gap-8 px-5 py-8 @2xl:px-10">
        <header className="flex flex-col gap-4">
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-balance text-ink-heading">{joining ? m.joined : m.title}</h2>
            <p className="mt-1.5 line-clamp-2 max-w-[70ch] text-sm leading-6 text-ink-muted">{request}</p>
          </div>
          {/* The progress in words for a screen reader; the squares show it to the eye. */}
          <div
            role="progressbar"
            aria-label={m.progressLabel}
            aria-valuemin={0}
            aria-valuemax={total || undefined}
            aria-valuenow={ready > 0 ? ready : undefined}
            aria-valuetext={total > 0 ? m.ready(ready, total) : m.planning}
          />
        </header>
        <div className="grid items-start gap-8 @xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @4xl:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] @4xl:gap-12">
          <ol aria-label={m.phasesLabel} className="flex flex-col">
            {phases.map((phase, at) => {
              const detail = detailOf(phase, total, ready);
              const last = at === phases.length - 1;
              return (
                <li key={phase.id} aria-current={phase.state === "running" ? "step" : undefined} className="relative grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 pb-5 last:pb-0">
                  {last ? null : <span aria-hidden className={cn("absolute start-3 top-6 bottom-0 w-px", phase.state === "done" ? "bg-chosen/40" : "bg-line")} />}
                  <span
                    className={cn(
                      "relative grid size-6 place-items-center rounded-full border bg-card",
                      phase.state === "waiting" ? "border-line-strong/40" : phase.state === "running" && !joining ? "border-transparent bg-transparent" : "border-success/50"
                    )}
                  >
                    {phase.state === "waiting" ? <span aria-hidden className="size-1.5 rounded-full bg-line-strong/40" /> : phase.state === "running" && !joining ? <WaveMark /> : <StepMark status="done" />}
                  </span>
                  <span className="min-w-0 pt-0.5">
                    <span className={cn("block text-sm leading-5", phase.state === "waiting" ? "text-ink-muted" : "font-semibold text-ink-heading")}>
                      {m.phases[phase.id]}
                      <span className="sr-only">: {m.states[phase.state]}</span>
                    </span>
                    {detail ? <span className="mt-0.5 line-clamp-2 block text-xs leading-5 break-words text-ink-muted">{detail}</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
          {pages.length > 0 && plan.widgets ? (
            <PageAssembly pages={pages} joining={joining} freeform={plan.freeform} />
          ) : (
            <ul aria-hidden className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-3">
              {plan.templates.map((id, at) => (
                <li key={`${id}-${at}`} className={styles.making}>
                  <TemplateDiagram template={getPageTemplate(id)} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <p role="status" className="sr-only">
          {total > 0 && ready > 0 ? m.ready(ready, total) : m.planning}
        </p>
      </div>
    </div>
  );
}
