import { Check, X } from "lucide-react";
import { cn } from "cn";

import type { RunStage } from "@/development-dataworkbench/domain/generation";
import { currentStep, phasesOf, type Phase, type PhaseId } from "@/development-dataworkbench/domain/generation-steps";
import { arrangementCount, getArrangement } from "@/development-dataworkbench/domain/page-layout";
import { getPageTemplate } from "@/development-dataworkbench/domain/page-template";
import { indicatorsOf, kindsOf } from "@/development-dataworkbench/domain/widget-structure";
import { TemplateDiagram } from "@/development-dataworkbench/features/editor/PageTemplatePanel";
import { StepMark } from "@/development-dataworkbench/features/generation/StepLog";
import { StructurePreview } from "@/development-dataworkbench/features/widget-builder/StructurePreview";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { PagePlan } from "@/development-dataworkbench/state/request-store";
import { useGenerationStore } from "@/development-dataworkbench/state/generation-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

import { useLive } from "./backend";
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

/** The report's pages while they fill: each widget is drawn as it will be, faint until its turn comes. */
function PageAssembly({ plan, stages }: { plan: PagePlan; stages: (RunStage | null)[] }) {
  const widgets = plan.widgets ?? [];
  const arrangement = getArrangement(plan.layout);
  const perPage = plan.freeform ? widgets.length : arrangementCount(arrangement);
  const columns = plan.freeform || arrangement.size === "third" ? 3 : arrangement.size === "half" ? 2 : 1;
  const pages = Array.from({ length: Math.ceil(widgets.length / Math.max(1, perPage)) }, (_, page) =>
    widgets.slice(page * perPage, (page + 1) * perPage).map((widget, at) => ({ widget, stage: stages[page * perPage + at] ?? null }))
  );
  return (
    <ol aria-label={m.widgets} className="flex flex-wrap justify-center gap-5">
      {pages.map((page, number) => (
        <li key={number} className="flex w-full max-w-72 min-w-0 flex-col gap-2 @2xl:w-64">
          <div className="rounded-[4px] border border-line bg-card p-3 shadow-sm">
            <ul className={cn("grid items-start gap-2", columns === 3 ? "grid-cols-3" : columns === 2 ? "grid-cols-2" : "grid-cols-1")}>
              {page.map(({ widget, stage }) => {
                const done = stage === "done";
                const failed = stage === "failed";
                const making = stage === "loading" || stage === "writing";
                return (
                  <li key={widget.id} className="relative min-w-0">
                    <div className={cn("transition-opacity duration-500", !done && !making && !failed && "opacity-45", making && styles.making)}>
                      <StructurePreview elements={kindsOf(widget)} className={cn("transition-colors", making && "border-chosen", done && "border-line-strong/70")} />
                    </div>
                    {done || failed ? (
                      <span aria-hidden className={cn("absolute -end-1.5 -top-1.5 grid size-4 place-items-center rounded-full text-white", done ? "bg-success" : "bg-error")}>
                        {done ? <Check className="size-2.5" strokeWidth={3} /> : <X className="size-2.5" strokeWidth={3} />}
                      </span>
                    ) : null}
                    <span className="sr-only">
                      {widget.title.trim() || indicatorsOf(widget).join(", ")}: {messages.generation.stage[stage ?? "queued"]}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          {plan.freeform ? null : <p className="text-center text-xs text-ink-muted">{messages.chatPage.report.page(number + 1, pages.length)}</p>}
        </li>
      ))}
    </ol>
  );
}

// What a guided report shows while the API makes it (owner requests 2026-12-14 and 21): the phases of the
// work, each with what came of it, beside the report's pages, which fill as their widgets are ready. The
// phases and counts are those of the steps the API recorded, with or without an AI model; each call is
// listed in the chat beside the canvas. The canvas stays covered until the report is finished, so no
// half-filled page shows behind it. Polite status (R-19); motion stops when less of it is asked for (R-20).
export function GenerationOverlay() {
  const building = useLive((state) => state.building);
  const report = useLive((state) => state.report);
  const stages = useGenerationStore((state) => state.stages);
  const request = useRequestStore((state) => state.fields.request);
  if (!building) return null;
  const { plan } = building;
  const ids = building.phase === "generating" ? (report?.pages.flatMap((page) => page.widgets.map((widget) => widget.id)) ?? []) : [];
  const byWidget = ids.map((id) => stages[id] ?? null);
  const total = ids.length || plan.widgets?.length || 0;
  const ready = byWidget.filter((stage) => stage === "done" || stage === "failed").length;
  const phases = phasesOf(building.steps);
  return (
    <div data-print-hide className="@container absolute inset-0 z-20 overflow-y-auto bg-page">
      <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center gap-8 px-5 py-8 @2xl:px-10">
        <header className="flex flex-col gap-4">
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-balance text-ink-heading">{m.title}</h2>
            <p className="mt-1.5 line-clamp-2 max-w-[70ch] text-sm leading-6 text-ink-muted">{request}</p>
          </div>
          <div
            role="progressbar"
            aria-label={m.progressLabel}
            aria-valuemin={0}
            aria-valuemax={total || undefined}
            aria-valuenow={ready > 0 ? ready : undefined}
            aria-valuetext={total > 0 ? m.ready(ready, total) : m.planning}
            className={cn("h-1 w-full rounded-full bg-line", styles.track)}
          >
            {ready > 0 ? (
              <span className="block h-full rounded-full bg-chosen transition-[width] duration-700" style={{ width: `${(ready / total) * 100}%` }} />
            ) : (
              <span className={cn("rounded-full bg-chosen", styles.moving)} />
            )}
          </div>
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
                      phase.state === "waiting" ? "border-line-strong/40" : phase.state === "running" ? "border-chosen" : "border-success/50"
                    )}
                  >
                    {phase.state === "waiting" ? <span aria-hidden className="size-1.5 rounded-full bg-line-strong/40" /> : <StepMark status={phase.state} />}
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
          {plan.widgets && plan.widgets.length > 0 ? (
            <PageAssembly plan={plan} stages={byWidget} />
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
