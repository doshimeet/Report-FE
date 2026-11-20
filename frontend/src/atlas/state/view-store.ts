// View store (R-30): UI-only state. Never written to the server.

import { create } from "zustand";

import type { LayoutMode } from "@/atlas/domain/layout";

/** Foldable sections of the left pane (the Outline is always open). */
export type PaneSectionId = "widgets" | "pageLayouts" | "pageTemplates";

// PROPOSED defaults: the palette is open, the two layout sections are folded.
const DEFAULT_SECTIONS: Record<PaneSectionId, boolean> = {
  widgets: true,
  pageLayouts: false,
  pageTemplates: false,
};

interface ViewState {
  /** Open or closed per section. UI-only, never persisted. Sections fold independently. */
  openSections: Record<PaneSectionId, boolean>;
  toggleSection: (id: PaneSectionId) => void;
  selectedId: string | null;
  select: (id: string | null) => void;
  /** Layout mode is view state: it changes how widgets are drawn, never where they are stored. */
  layoutMode: LayoutMode;
  setLayoutMode: (mode: LayoutMode) => void;
  /** Set by the outline when a row is activated, so the canvas brings that widget into view. The
   *  tick makes a repeat request for the same widget count as a new one. */
  revealRequest: { id: string; tick: number } | null;
  requestReveal: (id: string) => void;
  /** The widget being edited in place (its pencil is on), or null. One at a time. UI-only. */
  editingId: string | null;
  setEditingId: (id: string | null) => void;
}

export const useViewStore = create<ViewState>()((set) => ({
  openSections: DEFAULT_SECTIONS,
  toggleSection: (id) =>
    set((state) => ({
      openSections: { ...state.openSections, [id]: !state.openSections[id] },
    })),
  revealRequest: null,
  requestReveal: (id) =>
    set((state) => ({
      revealRequest: { id, tick: (state.revealRequest?.tick ?? 0) + 1 },
    })),
  editingId: null,
  setEditingId: (id) => set({ editingId: id }),
  selectedId: null,
  select: (id) => set({ selectedId: id }),
  layoutMode: "freeform",
  setLayoutMode: (layoutMode) => set({ layoutMode }),
}));
