// The header and footer the author gave the pages of each report (owner request 2026-12-29). The API has no place for
// them yet, so they are kept in this browser, by report. Asked of the backend team: a place in the report's settings.

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { EDGE_MAX_LETTERS, type EdgeSlot, type PageEdges } from "@/development-dataworkbench/domain/page-edges";
import type { SectionStyle } from "@/development-dataworkbench/domain/widget-sections";

interface PageEdgesState {
  byReport: Record<string, PageEdges>;
  setText: (report: string, slot: EdgeSlot, text: string) => void;
  setStyle: (report: string, slot: EdgeSlot, patch: SectionStyle) => void;
  reset: (report: string) => void;
}

export const usePageEdges = create<PageEdgesState>()(
  persist(
    (set) => {
      const change = (report: string, slot: EdgeSlot, next: (now: NonNullable<PageEdges[EdgeSlot]>) => PageEdges[EdgeSlot]) =>
        set(({ byReport }) => ({ byReport: { ...byReport, [report]: { ...byReport[report], [slot]: next(byReport[report]?.[slot] ?? {}) } } }));
      return {
        byReport: {},
        setText: (report, slot, text) =>
          change(report, slot, (now) => ({ ...now, text: text.replace(/\s*\n\s*/g, " ").slice(0, EDGE_MAX_LETTERS) })),
        setStyle: (report, slot, patch) => change(report, slot, (now) => ({ ...now, style: { ...now.style, ...patch } })),
        reset: (report) =>
          set(({ byReport }) => {
            const rest = { ...byReport };
            delete rest[report];
            return { byReport: rest };
          }),
      };
    },
    { name: "atlas-page-edges" }
  )
);

/** The text being edited. `page`: the page it was pressed on (zero-based), or null when it is edited in the properties. */
export const useEdgeFocus = create<{ focus: { slot: EdgeSlot; page: number | null } | null }>()(() => ({ focus: null }));
export const pickEdge = (slot: EdgeSlot, page: number | null) => useEdgeFocus.setState({ focus: { slot, page } });
export const leaveEdge = () => useEdgeFocus.setState({ focus: null });
