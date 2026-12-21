// Request and generation on the one canvas screen (R-27: this hook reads the stores,
// the components stay presentational). There are no steps or stages. Everything here is a
// SIMULATION: no backend exists, so the generation run is played by
// timers.
//
// The draft starts as one blank page. The new-report modal, opened from the Guided report item: step 1 is the request and persona
// preset, step 2 the clarifying questions. Confirming step 2 creates the report context and loads
// the sample report onto the canvas.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { reportSignature } from "@/development-dataworkbench/domain/report-signature";
import { sampleContentFor, sampleContext } from "@/development-dataworkbench/demo/sample-generator";
import { widgetCostUsd } from "@/development-dataworkbench/domain/cost";
import {
  MOCK_CLAIM_COUNT,
  countRun,
  failingIndex,
  isBusy,
  retrySchedule,
  widgetSchedule,
  type ScheduleStep,
} from "@/development-dataworkbench/domain/generation";
import {
  PERSONAS,
  REPORT_TYPES,
  SOURCES,
  fieldLabelFor,
  parseIndicators,
  type RequestFields,
} from "@/development-dataworkbench/domain/request";
import { namesOfCodes } from "@/development-dataworkbench/domain/tile-map";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { anatomyAfterGeneration, anatomyOf } from "@/development-dataworkbench/domain/widget-anatomy";
import { LIVE } from "@/development-dataworkbench/live/mode";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useGenerationStore } from "@/development-dataworkbench/state/generation-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { createPlannedPages, createProposal } from "@/development-dataworkbench/registries/proposal-registry";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";
import { useViewStore } from "@/development-dataworkbench/state/view-store";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useSpendStore } from "@/development-dataworkbench/state/spend-store";
import { useFinaliseStore } from "@/development-dataworkbench/state/finalise-store";

// The clarifying questions ("Check the details") are skipped for now (owner request 2026-12-12): the
// request makes the report at once. Set this to true to ask them again.
const ASK_DETAILS: boolean = false;

export function useFlow(widgets: WidgetModel[]) {
  const created = useRequestStore((state) => state.created);
  const create = useRequestStore((state) => state.create);
  const loadWidgets = useDraftStore((state) => state.loadWidgets);
  const [formOpen, setFormOpenState] = useState(false);
  const [step, setStep] = useState<"request" | "clarify">("request");
  const loaded = useRef(false);
  // The request before it was cleared, for Undo.
  const [cleared, setCleared] = useState<{ created: boolean; fields: RequestFields } | null>(null);

  const fields = useRequestStore((state) => state.fields);
  const setLayoutMode = useViewStore((state) => state.setLayoutMode);

  // Puts the proposed structure on the canvas once: pages and widgets for the report type, with no
  // data yet. It opens as a multi-page report so the pages are visible. Generate fills it in.
  const loadReport = useCallback(() => {
    if (loaded.current) return;
    loaded.current = true;
    // Pages already built from templates or widgets are kept: the request is made, nothing replaced.
    if (useDraftStore.getState().widgets.length > 0) return;
    loadWidgets(createProposal(fields.reportTypeId));
    setLayoutMode("multi");
  }, [loadWidgets, setLayoutMode, fields.reportTypeId]);

  const setField = useRequestStore((state) => state.setField);

  // Opening always starts at the request step.
  const setFormOpen = useCallback((open: boolean) => {
    if (open) setStep("request");
    setFormOpenState(open);
  }, []);

  // The modal no longer opens by itself (owner request 2026-12-10): the workspace starts on a blank
  // canvas, and the request is the Guided report in the left menu (or the header's Request button).

  // The "Get started" journey already made the request: load its proposed pages once, with no form.
  useEffect(() => {
    if (useRequestStore.getState().consumeAutoLoad()) loadReport();
  }, [loadReport]);

  // The guided flow made the whole request: its pages become the report on
  // the canvas (any other was put aside first, see reports-store) and are generated at once (owner request 2026-12-12). The person saw the
  // pages, the widgets and the cost on the flow's last step, and confirmed
  // there (J1 step 4). With the API on, the API plans and generates the pages (useLiveFlow takes them).
  const pendingPages = useRequestStore((state) => state.pendingPages);
  const runPages = useRef<(widgets: WidgetModel[]) => void>(() => {});
  useEffect(() => {
    if (!pendingPages || LIVE) return;
    const plan = useRequestStore.getState().consumePendingPages();
    if (!plan) return;
    loaded.current = true;
    const made = createPlannedPages(plan.templates, plan.layout, useRequestStore.getState().fields);
    // A new report on a clean canvas: nothing of the last one is left to select, undo or finish.
    loadWidgets(made);
    // A new report is vertical, whatever the last one was (owner request 2026-12-12).
    useDraftStore.setState({ removed: null, pageLayoutId: null, minPages: 0, orientation: "portrait" });
    useViewStore.setState({ editingId: null, selectedId: null, selectedPage: null, pageLayoutIds: {} });
    setLayoutMode("multi");
    window.setTimeout(() => runPages.current(made), 0);
  }, [pendingPages, loadWidgets, setLayoutMode]);

  // Step 1 (request and persona preset) leads to step 2 (clarifying questions). The report exists,
  // and the canvas gets its widgets, only once step 2 is confirmed.
  const onBack = useCallback(() => setStep("request"), []);
  const onConfirm = useCallback(() => {
    create();
    setFormOpenState(false);
    setCleared(null);
    loadReport();
  }, [create, loadReport]);
  const onContinue = useCallback(() => {
    if (ASK_DETAILS) setStep("clarify");
    else onConfirm();
  }, [onConfirm]);

  // Clear the request (owner request 2026-12-12): every answer goes back to its default, and the next
  // request may put its pages on an empty canvas again. It can be undone (R-10).
  const clearRequest = useCallback(() => {
    const { created, fields, clearRequest } = useRequestStore.getState();
    setCleared((before) => before ?? { created, fields });
    clearRequest();
    loaded.current = false;
  }, []);
  const undoClearRequest = useCallback(() => {
    if (cleared) useRequestStore.setState(cleared);
    setCleared(null);
  }, [cleared]);

  // The request summary: one line, and the full details for the disclosure.
  const summary = useMemo(() => {
    // A role in the author's own words is named by them.
    const persona = (fields.personaId === "custom" && fields.role?.trim()) || fieldLabelFor(PERSONAS, fields.personaId);
    return {
      // A report read back from the API holds codes.
      line: [persona, namesOfCodes(fields.economies.split(", ")).join(", "), fields.period]
        .filter((item) => item.trim() !== "")
        .join(" · "),
      details: [
        { label: messages.request.reportType, value: fieldLabelFor(REPORT_TYPES, fields.reportTypeId) },
        { label: messages.request.persona, value: persona },
        { label: messages.request.audience, value: fields.audience },
        { label: messages.request.toneLength, value: fields.toneLength },
        { label: messages.request.economies, value: fields.economies },
        { label: messages.request.period, value: fields.period },
        {
          label: messages.request.sources,
          value: SOURCES.filter((s) => (fields.sources ?? []).includes(s.id))
            .map((s) => s.label)
            .join(", "),
        },
        {
          label: messages.request.external,
          value: fields.externalPublishing ? messages.request.externalYes : messages.request.externalNo,
        },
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

  const updateWidget = useDraftStore((state) => state.updateWidget);
  // A widget that finishes a run now has its data, so it is no longer only a proposal. A sample-data
  // widget with no data yet is filled from the request (its economies, period and wording) by the sample generator
  // (R-37: still sample data, and its description says so when it has none of its own).
  const finish = useCallback(
    (id: string) => {
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      if (!widget) return;
      const fields = useRequestStore.getState().fields;
      const context = sampleContext(
        fields,
        parseIndicators(fields.indicators).find((name) => name === widget.title)
      );
      // Only a widget that has no data yet is filled, so a later run never replaces numbers the user
      // has edited (R-13: never overwrite silently).
      const content =
        widget.isSample && widget.proposed ? sampleContentFor(widget.content.kind, context) : null;
      if (!content) {
        updateWidget(id, { proposed: false });
        return;
      }
      updateWidget(id, {
        proposed: false,
        content,
        // A filled widget is generated content at a new version (R-14: generation complete), with
        // fresh data and tags from the request. SIMULATED version id until the server mints them.
        anatomy: anatomyAfterGeneration(anatomyOf(widget), {
          versionId: crypto.randomUUID(),
          at: new Date().toISOString(),
          tags: {
            topics: [],
            economies: context.economies.map((e) => e.name),
            indicators: fields.indicators
              .split(",")
              .map((name) => name.trim())
              .filter((name) => name !== ""),
          },
        }),
        ...(widget.description.trim()
          ? {}
          : {
              description: messages.charts.sampleDescription(
                context.economies.map((e) => e.name),
                context.years
              ),
            }),
      });
    },
    [updateWidget]
  );
  // Leaving the workspace during a run (for the chat page, say) does not stop it: the widgets still
  // waiting are finished at once, as a server would finish them, so the report is whole elsewhere.
  useEffect(
    () => () => {
      clearTimers();
      for (const [id, stage] of Object.entries(useGenerationStore.getState().stages)) {
        if (!isBusy(stage)) continue;
        finish(id);
        setWidgetStage(id, "done");
      }
    },
    [clearTimers, finish, setWidgetStage]
  );
  const play = useCallback(
    (id: string, steps: ScheduleStep[]) => {
      for (const step of steps) {
        timers.current.push(
          window.setTimeout(() => {
            if (step.stage === "done") finish(id);
            setWidgetStage(id, step.stage);
          }, step.at)
        );
      }
    },
    [setWidgetStage, finish]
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

  // Kill switch: while on, nothing new starts, and a run in flight is ended.
  const killed = useSpendStore((state) => state.killed);
  const setKilled = useSpendStore((state) => state.setKilled);
  const toggleKill = useCallback(() => {
    if (!killed) clearRun();
    setKilled(!killed);
  }, [killed, clearRun, setKilled]);

  const startRun = useCallback(() => {
    if (killed) return;
    clearTimers();
    const covered = widgets.filter((w) => !w.hidden);
    if (covered.length === 0) return;
    begin(covered.map((w) => w.id));
    // The simulated failure never lands on a widget whose content is the person's own (an image):
    // there is nothing to fetch for it (owner request 2026-12-13).
    const fetched = covered.filter((w) => getWidgetDefinition(w.content.kind).ownContent !== true);
    const failId = fetched[failingIndex(fetched.map((w) => w.content.kind === "text"))]?.id;
    covered.forEach((w, index) => {
      play(w.id, widgetSchedule(index, w.content.kind === "text", w.id === failId));
    });
  }, [killed, widgets, begin, clearTimers, play]);

  // A sample-data widget added by hand is generated at once, on its own (like a retry, it always
  // succeeds in the simulation), so it shows data without another run of the whole report.
  const track = useGenerationStore((state) => state.track);
  const generateOne = useCallback(
    (id: string) => {
      if (killed) return;
      track(id);
      play(id, retrySchedule(false));
    },
    [killed, track, play]
  );

  // The planned pages, one widget after another. None fails here: the failure of the demo run
  // (failingIndex) is for a run started by hand.
  useEffect(() => {
    runPages.current = (made) => {
      clearRun();
      if (killed) return;
      made.forEach((w, index) => {
        track(w.id);
        play(w.id, widgetSchedule(index, w.content.kind === "text", false));
      });
    };
  }, [killed, clearRun, track, play]);

  const retry = useCallback(
    (id: string) => {
      const widget = widgets.find((w) => w.id === id);
      if (!widget) return;
      play(id, retrySchedule(widget.content.kind === "text"));
    },
    [widgets, play]
  );

  // Finalise: freezes the checks of the finished run as a version. Hidden widgets are not part of
  // the output (R-11), so they are not counted. The version goes stale as soon as the report or its
  // checks differ from the snapshot, and the PDF export needs a current version.
  const version = useFinaliseStore((state) => state.version);
  const versions = useFinaliseStore((state) => state.versions);
  const finaliseStore = useFinaliseStore((state) => state.finalise);
  const visible = useMemo(() => widgets.filter((w) => !w.hidden), [widgets]);
  const signature = useMemo(() => reportSignature(widgets, stages), [widgets, stages]);
  const canFinalise = counts.finished && counts.done > 0 && !killed;
  const finalise = useCallback(() => {
    if (!canFinalise) return;
    finaliseStore({
      reportId: useRequestStore.getState().reportId,
      title: summary.line,
      widgets,
      request: fields,
      verified: counts.done,
      total: visible.length,
      costUsd: visible.reduce((sum, w) => sum + widgetCostUsd(w.content.kind), 0),
      checks: visible.map((w) => ({
        id: w.id,
        title: w.title || messages.widget.untitled,
        verified: stages[w.id] === "done",
      })),
      signature,
    });
  }, [canFinalise, finaliseStore, summary.line, widgets, fields, counts.done, visible, stages, signature]);
  const stale = version !== null && version.signature !== signature;
  const exportReady = version !== null && !stale;
  // The current draft: a report on the canvas that has no current finalised version yet.
  const draft =
    created && visible.length > 0 && !exportReady
      ? {
          title: summary.line,
          widgets: visible.length,
          done: counts.done,
          generated: counts.total > 0,
          running,
        }
      : null;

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
    form: { open: formOpen, setOpen: setFormOpen, step, fields, setField, onContinue, onBack, onConfirm },
    clearRequest,
    requestCleared: cleared !== null,
    undoClearRequest,
    dismissRequestCleared: () => setCleared(null),
    summary,
    generate: {
      run: counts,
      visibleText,
      failedNote,
      liveText,
      running,
    },
    finalise: { version, versions, stale, canFinalise: canFinalise && !running, exportReady, onFinalise: finalise, killed, onToggleKill: toggleKill },
    draft,
    stages,
    startRun,
    clearRun,
    retry,
    generateOne,
    claimCount: MOCK_CLAIM_COUNT,
  };
}
