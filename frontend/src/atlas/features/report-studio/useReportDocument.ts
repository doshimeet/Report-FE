import { useCallback, useEffect, useRef, useState } from "react";

import {
  loadReport, reportError, saveDocument, type DocumentLayout, type WidgetEdit,
} from "@/atlas/services/report-document";
import type { ApiReport, ApiWidget } from "@/atlas/services/types";

import { layoutOf } from "./layout";
import { materializeCanvas } from "./canvas-geometry";

type SaveState = "saved" | "pending" | "saving" | "error";

function widgetWithEdit(widget: ApiWidget | undefined, edit: WidgetEdit): ApiWidget {
  const current: ApiWidget = widget ?? {
    id: edit.id, type: edit.type, title: edit.title ?? "", state: "planned",
    width: "full", row_version: 0, source_line: null, verified: null, failure: null,
    plan: null, content: null, insight: null,
  };
  return {
    ...current,
    ...(edit.title === undefined ? {} : { title: edit.title }),
    ...(edit.text === undefined ? {} : {
      state: "draft", failure: null,
      content: { blocks: edit.text.split("\n\n").map((text) => ({ type: "paragraph", children: [{ text }] })) },
    }),
    ...(edit.rich_text === undefined ? {} : { state: "draft", failure: null, content: edit.rich_text }),
    ...(edit.studio === undefined ? {} : { state: "draft", failure: null, content: edit.studio }),
    ...(edit.finding === undefined ? {} : { insight: edit.finding ? { children: [{ text: edit.finding }] } : null }),
  };
}

export function useReportDocument(id: string) {
  const [report, setReport] = useState<ApiReport | null>(null);
  const [layout, setLayout] = useState<DocumentLayout | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const server = useRef<ApiReport | null>(null);
  const working = useRef<DocumentLayout | null>(null);
  const edits = useRef(new Map<string, WidgetEdit>());
  const revision = useRef(0);
  const savedRevision = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flight = useRef<Promise<boolean> | null>(null);

  const read = useCallback(async (signal?: AbortSignal) => {
    try {
      const next = await loadReport(id, signal);
      if (signal?.aborted) return;
      server.current = next;
      setReport(next);
      if (revision.current === savedRevision.current) {
        working.current = layoutOf(next);
        materializeCanvas(working.current);
        setLayout(working.current);
      }
      setError("");
    } catch (cause) {
      if (!signal?.aborted) setError(reportError(cause, "The report could not load."));
    }
  }, [id]);

  useEffect(() => {
    const abort = new AbortController();
    void read(abort.signal);
    return () => {
      abort.abort();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [read]);

  const flush = useCallback((): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    if (flight.current) return flight.current;
    if (!working.current || !server.current || revision.current === savedRevision.current) return Promise.resolve(true);
    const send = async () => {
      setSaveState("saving");
      setError("");
      try {
        while (revision.current !== savedRevision.current && working.current && server.current) {
          const sentRevision = revision.current;
          const sentEdits = [...edits.current.values()];
          const next = await saveDocument(id, working.current, sentEdits, server.current.row_version);
          server.current = next;
          savedRevision.current = sentRevision;
          for (const edit of sentEdits) {
            if (edits.current.get(edit.id) === edit) edits.current.delete(edit.id);
          }
          setReport(next);
        }
        setSaveState("saved");
        setConflict(false);
        return true;
      } catch (cause) {
        setSaveState("error");
        setConflict((cause as { status?: number }).status === 409);
        setError(reportError(cause, "The report could not save. Retry to keep your changes."));
        return false;
      } finally {
        flight.current = null;
      }
    };
    flight.current = send();
    return flight.current;
  }, [id]);

  function update(change: (next: DocumentLayout) => void, changes?: WidgetEdit | WidgetEdit[], removed?: string[]) {
    if (!working.current) return;
    const next = structuredClone(working.current);
    change(next);
    materializeCanvas(next);
    for (const edit of Array.isArray(changes) ? changes : changes ? [changes] : []) {
      edits.current.set(edit.id, { ...edits.current.get(edit.id), ...edit });
    }
    for (const id of removed ?? []) edits.current.delete(id);
    working.current = next;
    revision.current += 1;
    setSaveState("pending");
    setLayout(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 450);
  }

  async function reloadSaved() {
    edits.current.clear();
    savedRevision.current = revision.current;
    setSaveState("saved");
    setConflict(false);
    await read();
  }

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (revision.current === savedRevision.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const widgets = new Map(report?.pages.flatMap((page) => page.widgets.map((widget) => [widget.id, widget] as const)));
  for (const edit of edits.current.values()) widgets.set(edit.id, widgetWithEdit(widgets.get(edit.id), edit));

  return { report, layout, widgets, error, conflict, saveState, update, flush, read, reloadSaved };
}
