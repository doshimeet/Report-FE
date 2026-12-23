// The reports of this session (R-30; owner request 2026-12-12: a person can have several, and the chat
// asks which one a widget goes into). UI-side and simulated until the server keeps reports.
//
// One report is OPEN: it is in the draft, request, generation and view stores, where the canvas edits
// it. The others are PARKED here as snapshots. Opening one swaps it with the open one, so nothing is
// lost and the rest of the app keeps reading one report. Kept over a refresh by draft-session.ts.

import { useMemo } from "react";
import { create } from "zustand";

import { isBusy, type RunStage } from "@/development-dataworkbench/domain/generation";
import type { RequestFields } from "@/development-dataworkbench/domain/request";
import { createWidgetId, lowestFreeY, ADD_ORIGIN, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useFinaliseStore, type FinalVersion } from "@/development-dataworkbench/state/finalise-store";
import { useGenerationStore } from "@/development-dataworkbench/state/generation-store";
import { newReportId, useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

const VERSION = 1;

/** The open report as data: its widgets, its request and its finished generation. */
export function takeSnapshot() {
  const { widgets, pageLayoutId, minPages, orientation } = useDraftStore.getState();
  const { reportId, created, fields, fromGuided } = useRequestStore.getState();
  const { layoutMode, pageLayoutIds } = useViewStore.getState();
  return {
    version: VERSION,
    draft: { widgets, pageLayoutId, minPages, orientation },
    request: { reportId, created, fields, fromGuided },
    stages: useGenerationStore.getState().stages,
    view: { layoutMode, pageLayoutIds },
  };
}
export type ReportSnapshot = ReturnType<typeof takeSnapshot>;

export function isSnapshot(value: unknown): value is ReportSnapshot {
  const saved = value as ReportSnapshot | null;
  return saved?.version === VERSION && Array.isArray(saved.draft?.widgets);
}

/** Puts a report in the stores the canvas reads. */
export function applySnapshot(saved: ReportSnapshot) {
  useDraftStore.setState({ ...saved.draft, removed: null });
  const { reportId, created, fields, fromGuided } = saved.request;
  useRequestStore.setState({ reportId, created, fields, fromGuided });
  useViewStore.setState({ ...saved.view, selectedId: null, selectedPage: null, editingId: null });
  // A run in progress ended with the refresh or the swap, so its unfinished widgets offer Retry.
  const stages = Object.entries(saved.stages).map(([id, stage]): [string, RunStage] => [
    id,
    isBusy(stage) ? "failed" : stage,
  ]);
  useGenerationStore.setState({ stages: Object.fromEntries(stages) });
  latestVersionOf(saved.request.reportId);
}

/** The finalised version the workspace compares with is this report's own latest one. */
function latestVersionOf(reportId: string) {
  useFinaliseStore.setState((state) => ({
    version: state.versions.findLast((version) => version.reportId === reportId) ?? null,
  }));
}

interface ReportsState {
  /** The reports that are not open, the last one parked first. */
  parked: ReportSnapshot[];
}

export const useReportsStore = create<ReportsState>()(() => ({ parked: [] }));

const isReport = (created: boolean, widgets: readonly WidgetModel[]) => created || widgets.length > 0;

/** An empty workspace with no report. */
function closeReport() {
  useDraftStore.setState({ widgets: [], removed: null, pageLayoutId: null, minPages: 0, orientation: "portrait" });
  useGenerationStore.getState().clear();
  useViewStore.setState({ layoutMode: "multi", pageLayoutIds: {}, selectedId: null, selectedPage: null, editingId: null });
  useFinaliseStore.setState({ version: null });
  useRequestStore.setState({ created: false, reportId: newReportId(), fromGuided: false, pendingPages: null, autoLoad: false });
}

/** Puts the open report aside and leaves an empty workspace, for the report that comes next. */
export function parkOpenReport() {
  const open = takeSnapshot();
  if (isReport(open.request.created, open.draft.widgets)) {
    useReportsStore.setState((state) => ({ parked: [open, ...state.parked] }));
  }
  closeReport();
}

/** Live: keeps the open report on the list while the API's report `nextId` takes its place on the canvas. */
export function setAsideFor(nextId: string) {
  const open = takeSnapshot();
  const { reportId, created } = open.request;
  const aside = reportId !== nextId && isReport(created, open.draft.widgets) ? [open] : [];
  useReportsStore.setState((state) => ({
    parked: [...aside, ...state.parked.filter(({ request }) => request.reportId !== nextId && request.reportId !== reportId)],
  }));
}

/** Takes a report off the list of the ones that are not open. */
export function dropParked(reportId: string) {
  useReportsStore.setState((state) => ({ parked: state.parked.filter((saved) => saved.request.reportId !== reportId) }));
}

/** A finalised version goes on the canvas as a draft. While its report is still in progress, the two
 *  are kept apart: the version opens as a report of its own. */
export function openVersion(version: FinalVersion) {
  parkOpenReport();
  const taken = useReportsStore.getState().parked.some((saved) => saved.request.reportId === version.reportId);
  const reportId = version.reportId && !taken ? version.reportId : newReportId();
  useDraftStore.getState().loadWidgets(version.widgets);
  useRequestStore.setState({ created: true, reportId, fields: version.request });
  latestVersionOf(reportId);
}

export function openReport(reportId: string) {
  if (useRequestStore.getState().reportId === reportId) return;
  const target = useReportsStore.getState().parked.find((saved) => saved.request.reportId === reportId);
  if (!target) return;
  parkOpenReport();
  useReportsStore.setState((state) => ({ parked: state.parked.filter((saved) => saved !== target) }));
  applySnapshot(target);
}

/** A new, empty report for this request, opened. */
export function startEmptyReport(fields: RequestFields) {
  parkOpenReport();
  useRequestStore.setState({
    created: true,
    fields,
  });
}

/** Takes a report off the list. The open one leaves an empty workspace. */
export function removeReport(reportId: string) {
  if (useRequestStore.getState().reportId === reportId) {
    closeReport();
    return;
  }
  useReportsStore.setState((state) => ({
    parked: state.parked.filter((saved) => saved.request.reportId !== reportId),
  }));
}

/** Adds finished widgets (from the chat) to the end of a report, which opens: it is the one the
 *  person goes on with. Returns the new widgets' ids, in the order given. */
export function addToReport(reportId: string, widgets: readonly WidgetModel[]): string[] {
  openReport(reportId);
  const draft = useDraftStore.getState();
  return widgets.map((widget) => {
    const id = createWidgetId();
    draft.addWidget({
      ...widget,
      id,
      instanceId: undefined,
      position: { x: ADD_ORIGIN.x, y: lowestFreeY(useDraftStore.getState().widgets) },
    });
    // It has its data already, so its place in a run is done.
    useGenerationStore.setState((state) => ({ stages: { ...state.stages, [id]: "done" } }));
    return id;
  });
}

export interface ReportEntry {
  id: string;
  title: string;
  open: boolean;
  widgetIds: string[];
}

/** Every report of the session, the open one first. */
export function useReportList(): ReportEntry[] {
  const parked = useReportsStore((state) => state.parked);
  const widgets = useDraftStore((state) => state.widgets);
  const { created, reportId, fields } = useRequestStore();
  return useMemo(() => {
    const entry = (id: string, made: boolean, request: string, own: WidgetModel[], open: boolean): ReportEntry => ({
      id,
      // Made by hand from an empty canvas, it has no request of its own.
      title: (made && request.trim()) || messages.uiTree.untitledReport,
      open,
      widgetIds: own.map((widget) => widget.id),
    });
    return [
      ...(isReport(created, widgets) ? [entry(reportId, created, fields.request, widgets, true)] : []),
      ...parked.map(({ request, draft }) =>
        entry(request.reportId, request.created, request.fields.request, draft.widgets, false)
      ),
    ];
  }, [parked, widgets, created, reportId, fields.request]);
}
