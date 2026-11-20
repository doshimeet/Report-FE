// Request and generation on the one canvas screen (R-27: this hook reads the stores,
// the components stay presentational). There are no steps or stages. Everything here is a
// SIMULATION: no backend exists, so the generation run is played by
// timers.
//
// The draft starts empty. Submitting the new-report form creates the report context, closes the
// form and loads the sample report at once. There is no gating.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  MOCK_CLAIM_COUNT,
  countRun,
  failingIndex,
  retrySchedule,
  widgetSchedule,
  type ScheduleStep,
} from "@/atlas/domain/generation";
import {
  PERSONAS,
  REPORT_TYPES,
  fieldLabelFor,
} from "@/atlas/domain/request";
import type { WidgetModel } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { useGenerationStore } from "@/atlas/state/generation-store";
import { useRequestStore } from "@/atlas/state/request-store";
import { initialWidgets } from "@/atlas/domain/sample-data";
import { useDraftStore } from "@/atlas/state/draft-store";

export function useFlow(widgets: WidgetModel[]) {
  const created = useRequestStore((state) => state.created);
  const create = useRequestStore((state) => state.create);
  const loadWidgets = useDraftStore((state) => state.loadWidgets);
  const [formOpen, setFormOpen] = useState(false);
  const loaded = useRef(false);

  // Puts the sample report on the canvas once.
  const loadReport = useCallback(() => {
    if (loaded.current) return;
    loaded.current = true;
    loadWidgets(initialWidgets);
  }, [loadWidgets]);

  const fields = useRequestStore((state) => state.fields);
  const setField = useRequestStore((state) => state.setField);

  // Submit: create the report context, close the form, and put the sample report on the canvas at
  // once. Clarification is not part of the flow for now, so nothing is asked and nothing gates it.
  const onContinue = useCallback(() => {
    create();
    setFormOpen(false);
    loadReport();
  }, [create, loadReport]);

  // The request summary: one line, and the full details for the disclosure.
  const summary = useMemo(() => {
    const persona = fieldLabelFor(PERSONAS, fields.personaId);
    return {
      line: [persona, fields.economies, fields.period]
        .filter((item) => item.trim() !== "")
        .join(" · "),
      details: [
        { label: messages.request.reportType, value: fieldLabelFor(REPORT_TYPES, fields.reportTypeId) },
        { label: messages.request.persona, value: persona },
        { label: messages.request.audience, value: fields.audience },
        { label: messages.request.toneLength, value: fields.toneLength },
        { label: messages.request.economies, value: fields.economies },
        { label: messages.request.period, value: fields.period },
      ],
    };
  }, [fields]);

  // Generation (simulated)
  const stages = useGenerationStore((state) => state.stages);
  const begin = useGenerationStore((state) => state.begin);
  const clearStages = useGenerationStore((state) => state.clear);
  const setWidgetStage = useGenerationStore((state) => state.setStage);
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const play = useCallback(
    (id: string, steps: ScheduleStep[]) => {
      for (const step of steps) {
        timers.current.push(window.setTimeout(() => setWidgetStage(id, step.stage), step.at));
      }
    },
    [setWidgetStage]
  );

  // Hidden widgets are excluded from outputs (R-11), so a run does not cover them.
  const widgetIds = useMemo(() => widgets.map((w) => w.id), [widgets]);
  const counts = useMemo(() => countRun(stages, widgetIds), [stages, widgetIds]);
  const running = counts.total > 0 && !counts.finished;

  // Ends any run and forgets its stages (used when the canvas is cleared).
  const clearRun = useCallback(() => {
    clearTimers();
    clearStages();
  }, [clearTimers, clearStages]);

  const startRun = useCallback(() => {
    clearTimers();
    const covered = widgets.filter((w) => !w.hidden);
    if (covered.length === 0) return;
    begin(covered.map((w) => w.id));
    const failAt = failingIndex(covered.map((w) => w.content.kind === "text"));
    covered.forEach((w, index) => {
      play(w.id, widgetSchedule(index, w.content.kind === "text", index === failAt));
    });
  }, [widgets, begin, clearTimers, play]);

  const retry = useCallback(
    (id: string) => {
      const widget = widgets.find((w) => w.id === id);
      if (!widget) return;
      play(id, retrySchedule(widget.content.kind === "text"));
    },
    [widgets, play]
  );

  // Visible progress line, the failure note and the live region. The live region changes only at
  // the start and the end of a run (and again at a retry), once per stage, never per widget (R-19).
  const visibleText = counts.total === 0
    ? ""
    : counts.finished
      ? messages.generation.finished(counts.done, counts.total)
      : messages.generation.progress(counts.done, counts.total);
  const failedNote = counts.failed > 0 && counts.finished ? messages.generation.failedNote(counts.failed) : "";
  const liveText = counts.total === 0
    ? ""
    : counts.finished
      ? `${messages.generation.finished(counts.done, counts.total)}${failedNote ? `. ${failedNote}` : ""}`
      : messages.generation.announceStart(counts.total);

  return {
    created,
    form: { open: formOpen, setOpen: setFormOpen, fields, setField, onContinue },
    summary,
    generate: {
      run: counts,
      visibleText,
      failedNote,
      liveText,
      running,
    },
    stages,
    startRun,
    clearRun,
    retry,
    claimCount: MOCK_CLAIM_COUNT,
  };
}
