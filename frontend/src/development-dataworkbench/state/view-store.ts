// View store (R-30): UI-only state. Never written to the server.

import type { SectionId } from "@/development-dataworkbench/domain/widget-sections";
import { create } from "zustand";

import type { DepthSectionId } from "@/development-dataworkbench/domain/depth";
import type { LensScope } from "@/development-dataworkbench/domain/lens";
import type { JourneyView } from "@/development-dataworkbench/domain/journey";
import type { LayoutMode } from "@/development-dataworkbench/domain/layout";

/** Foldable sections of the left pane (the Outline is always open). */
export type PaneSectionId = "widgets" | "pageLayouts" | "pageTemplates" | "outline";

// PROPOSED defaults: the palette and the outline are open, the two layout sections are folded.
const DEFAULT_SECTIONS: Record<PaneSectionId, boolean> = {
  widgets: true,
  pageLayouts: false,
  pageTemplates: false,
  outline: true,
};

interface ViewState {
  /** Open or closed per section. UI-only, never persisted. Sections fold independently. */
  openSections: Record<PaneSectionId, boolean>;
  toggleSection: (id: PaneSectionId) => void;
  selectedId: string | null;
  /** Selecting a widget clears the page selection, and selecting nothing clears both. */
  select: (id: string | null) => void;
  /** The properties of the selection are shown. A selection alone does not open them (owner request 2026-12-23): its
   *  small tab at the right edge does, and they then stay open for the next selection until closed. */
  propertiesOpen: boolean;
  setPropertiesOpen: (open: boolean) => void;
  /** Set by a double click on the canvas (owner request 2026-12-28): the part whose field takes the focus, or no part,
   *  and then the focus stays where it is. Null: the properties were opened with their tab. */
  propertyRequest: { part: string | null } | null;
  askProperty: (part: string | null) => void;
  /** The page selected as a whole (zero-based), or null. Page layouts and templates then apply to it. */
  selectedPage: number | null;
  selectPage: (index: number | null) => void;
  /** The section of the selected widget being formatted (Canva-style), or null. Cleared whenever
   *  the selection changes. UI-only. */
  selectedSection: SectionId | null;
  selectSection: (section: SectionId | null) => void;
  /** Inside a Rich text widget's content: the section (block) being formatted, or null. UI-only. */
  selectedBlockId: string | null;
  selectBlock: (blockId: string | null) => void;
  /** The layout last applied to each page (zero-based index), only to show which one is active. */
  pageLayoutIds: Record<number, string>;
  setPageLayoutId: (index: number, id: string | null) => void;
  /** Layout mode is view state: it changes how widgets are drawn, never where they are stored. */
  layoutMode: LayoutMode;
  setLayoutMode: (mode: LayoutMode) => void;
  /** Set by the outline when a row is activated, so the canvas brings that widget into view. The
   *  tick makes a repeat request for the same widget count as a new one. */
  revealRequest: { id: string; tick: number } | null;
  requestReveal: (id: string) => void;
  /** Widgets just added from the chat, where they were seen already: their charts do not grow in once more on the
   *  canvas (owner request 2026-12-28). */
  seenIds: readonly string[];
  /** The widget being edited in place (its pencil is on), or null. One at a time. UI-only. */
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  /** At a glance (the scorecard page, features/scorecard) or In depth (the canvas). Chosen in the
   *  journey's last step and switched from the top bar. It never changes the draft or the PDF. */
  readingView: JourneyView;
  setReadingView: (view: JourneyView) => void;
  /** The In depth menu shows icons only when collapsed. UI-only. */
  depthMenuCollapsed: boolean;
  toggleDepthMenu: () => void;
  /** A request to bring an In depth section into view (Report generator asks for the builder).
   *  The In depth page handles it once and clears it. */
  depthSectionRequest: DepthSectionId | null;
  /** The lens the story is read through: the person's own, jobs, or the full picture. */
  lensScope: LensScope;
  setLensScope: (scope: LensScope) => void;
  requestDepthSection: (id: DepthSectionId | null) => void;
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
  seenIds: [],
  editingId: null,
  setEditingId: (id) => set({ editingId: id }),
  readingView: "depth",
  setReadingView: (view) => set({ readingView: view }),
  depthMenuCollapsed: false,
  toggleDepthMenu: () => set((state) => ({ depthMenuCollapsed: !state.depthMenuCollapsed })),
  depthSectionRequest: null,
  lensScope: "mine",
  setLensScope: (scope) => set({ lensScope: scope }),
  requestDepthSection: (id) => set({ depthSectionRequest: id }),
  selectedId: null,
  select: (id) =>
    set((state) => ({
      selectedId: id,
      selectedPage: null,
      selectedSection: id === state.selectedId ? state.selectedSection : null,
      selectedBlockId: id === state.selectedId ? state.selectedBlockId : null,
    })),
  propertiesOpen: false,
  setPropertiesOpen: (open) => set({ propertiesOpen: open, propertyRequest: null }),
  propertyRequest: null,
  askProperty: (part) => set({ propertiesOpen: true, propertyRequest: { part } }),
  selectedPage: null,
  selectPage: (index) =>
    set({ selectedPage: index, selectedId: null, selectedSection: null, selectedBlockId: null }),
  selectedSection: null,
  // Leaving the content also leaves its rich-text block.
  selectSection: (section) =>
    set((state) => ({
      selectedSection: section,
      selectedBlockId: section === "content" ? state.selectedBlockId : null,
    })),
  selectedBlockId: null,
  selectBlock: (blockId) =>
    set(blockId === null ? { selectedBlockId: null } : { selectedBlockId: blockId, selectedSection: "content" }),
  pageLayoutIds: {},
  setPageLayoutId: (index, id) =>
    set((state) => {
      const next = { ...state.pageLayoutIds };
      if (id === null) delete next[index];
      else next[index] = id;
      return { pageLayoutIds: next };
    }),
  // Vertical pages that fill one after another (owner request 2026-12-12); Freeform is a choice.
  layoutMode: "multi",
  setLayoutMode: (layoutMode) => set({ layoutMode }),
}));
