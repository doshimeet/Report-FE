import { useEffect } from "react";

import type { WidgetModel } from "@/atlas/domain/widget";
import { useFlow } from "@/atlas/features/editor/use-flow";
import { messages } from "@/atlas/platform/messages";
import { useRequestStore } from "@/atlas/state/request-store";
import type { FinalVersion } from "@/atlas/state/finalise-store";

import {
  LIVE,
  createReport,
  downloadPdf,
  finalise,
  generate,
  generateOffered,
  rebuild,
  resume,
  useLive,
} from "./backend";

// Made once, so they keep one identity: the canvas memoises its nodes on the widget renderer, which takes retry.
const startLive = () => void generate();
const retryLive = (id: string) => void rebuild(id);
const finaliseLive = () => void finalise();
const downloadLive = () => void downloadPdf();
// CLIENT-SIDE STOPGAP: the real export is a server job (open contract, R-39).
const printPage = () => window.print();

/**
 * The flow of the editor. With the API switched on, the report is stored, generated, finalised and
 * exported there. The texts and the request fields stay those of useFlow.
 */
export function useLiveFlow(widgets: WidgetModel[]) {
  const flow = useFlow(widgets);
  const report = useLive((state) => state.report);
  const notice = useLive((state) => state.notice);
  const busy = useLive((state) => state.busy);
  const waiting = useLive((state) => state.waiting);
  const { setOpen } = flow.form;

  useEffect(() => {
    if (!LIVE) return;
    void resume().then((found) => {
      if (found) setOpen(false);
    });
  }, [setOpen]);

  if (!LIVE) {
    return {
      ...flow,
      form: { ...flow.form, pending: null, failure: null, newReport: false },
      generate: { ...flow.generate, simulated: true, canGenerate: true },
      downloadPdf: printPage,
    };
  }

  // The API has no round of questions: the request goes straight to the report.
  const confirm = () =>
    void createReport(flow.form.fields).then((made) => {
      if (!made) return;
      useRequestStore.getState().create();
      setOpen(false);
    });

  // Opened or closed, the form starts without the failure of its last Continue.
  const openForm = (open: boolean) => {
    useLive.setState({ notice: null });
    setOpen(open);
  };

  // The request lists the indicators too, after the economies.
  const details = flow.summary.details.flatMap((item) =>
    item.label === messages.request.economies
      ? [item, { label: messages.request.indicators, value: flow.form.fields.indicators }]
      : [item]
  );

  const version: FinalVersion | null =
    report?.status === "finalised" && report.current_version
      ? {
          number: report.current_version.number,
          reportId: useRequestStore.getState().reportId,
          revision: report.current_version.number,
          title: report.title,
          verified: report.verified?.n ?? 0,
          total: report.verified?.m ?? 0,
          costUsd: 0,
          checks: report.pages
            .flatMap((page) => page.widgets)
            .filter((widget) => widget.state !== "hidden")
            .map((widget) => ({
              id: widget.id,
              title: widget.title,
              // A widget that failed to build has no numbers, so nothing of it passed.
              verified: widget.state !== "failed" && widget.verified !== null && widget.verified.n === widget.verified.m,
            })),
          widgets: [],
          request: flow.form.fields,
          signature: "",
          at: "",
        }
      : null;

  return {
    ...flow,
    // The form shows its own failure and progress: the notice bar sits outside its dialog. It always makes a
    // new report, since the request of a stored one does not change.
    form: {
      ...flow.form,
      setOpen: openForm,
      onContinue: confirm,
      onConfirm: confirm,
      pending: busy ? (waiting ? messages.live.waiting : messages.live.working) : null,
      failure: notice,
      newReport: true,
    },
    summary: { ...flow.summary, details },
    // In a draft, Generate is offered only to build again a widget that failed.
    generate: { ...flow.generate, simulated: false, canGenerate: generateOffered(report) },
    finalise: {
      ...flow.finalise,
      version,
      versions: version ? [version] : [],
      // A version of the API never goes stale: a finalised report takes no more edits.
      stale: false,
      exportReady: version !== null,
      canFinalise: flow.finalise.canFinalise && report?.status === "draft",
      onFinalise: finaliseLive,
    },
    startRun: startLive,
    retry: retryLive,
    claimCount: Object.keys(report?.claims ?? {}).length,
    downloadPdf: downloadLive,
  };
}
