import { useCallback, useEffect, useMemo } from "react";

import { type EdgeSlot, type PageEdges, type ResolvedEdges } from "@/development-dataworkbench/domain/page-edges";
import { useLive } from "@/development-dataworkbench/live/backend";
import { messages } from "@/development-dataworkbench/platform/messages";
import { leaveEdge, useEdgeFocus, usePageEdges } from "@/development-dataworkbench/state/page-edges-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

import type { FormatTarget } from "./SectionFormatBar";

const NONE: PageEdges = {};

/** The report whose header and footer these are. */
export function useEdgesOfReport() {
  const stored = useLive((state) => state.report?.id);
  const own = useRequestStore((state) => state.reportId);
  const id = stored ?? own;
  const chosen = usePageEdges((state) => state.byReport[id] ?? NONE);
  return { id, chosen };
}

/** Editing the header and footer: the text picked, what the format bar changes, and when it is left. */
export function useEdgeEditing(report: string, edges: ResolvedEdges) {
  const focus = useEdgeFocus((state) => state.focus);
  const { setText, setStyle, reset } = usePageEdges.getState();
  const picked = focus !== null;

  // A press anywhere else ends it. In the capture phase, since the canvas keeps its own presses to itself.
  useEffect(() => {
    if (!picked) return;
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest("[data-edge-slot], [data-format-bar]")) leaveEdge();
    };
    document.addEventListener("pointerdown", onPointer, true);
    return () => document.removeEventListener("pointerdown", onPointer, true);
  }, [picked]);
  // Another report, or leaving the canvas.
  useEffect(() => leaveEdge, [report]);

  const target = useMemo(
    (): FormatTarget | null =>
      focus ? { label: messages.pageEdges.slots[focus.slot], style: edges[focus.slot].style, apply: (patch) => setStyle(report, focus.slot, patch) } : null,
    [focus, edges, report, setStyle]
  );
  return {
    focus,
    target,
    setText: useCallback((slot: EdgeSlot, text: string) => setText(report, slot, text), [report, setText]),
    reset: useCallback(() => reset(report), [report, reset]),
  };
}
