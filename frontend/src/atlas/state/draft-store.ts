// Draft store (R-30): the widgets being edited. Zoom, viewport and selection are NOT here, they
// live in the view store and are never written to the server.

import { create } from "zustand";

import { applyPresetSizes, getPageLayout, type PageLayoutId } from "@/atlas/domain/page-layout";
import type { Point, WidgetModel, WidgetPatch } from "@/atlas/domain/widget";

interface DraftState {
  widgets: WidgetModel[];
  /** The report-level page layout preset, null for none (free behaviour). It is report structure
   *  that outputs depend on, so it is draft state, not view state (R-30). */
  pageLayoutId: PageLayoutId | null;
  /** A layout change (R-14). Sets the preset and rewrites each widget's size from its slot, in draft
   *  array order (hidden widgets included). Positions are never touched. Null clears the preset and
   *  leaves every size as it is. */
  applyPageLayout: (id: PageLayoutId | null) => void;
  /** Puts the report content in place once the report is ready (the sample report, until a
   *  generator exists). */
  loadWidgets: (widgets: WidgetModel[]) => void;
  addWidget: (widget: WidgetModel) => void;
  /** A layout change (R-14). Appends a template's widgets in order and switches the page layout off,
   *  because the template carries its own arrangement. */
  addPageWidgets: (widgets: WidgetModel[]) => void;
  updateWidget: (id: string, patch: WidgetPatch) => void;
  /** A layout change. It never creates a widget version (R-14). */
  moveWidget: (id: string, position: Point) => void;
  /** A layout change (R-14). Moves one step in the report order and clamps at the ends. Returns
   *  whether anything moved. */
  reorderWidget: (id: string, direction: "up" | "down") => boolean;
  /** A layout change (R-14): never creates a version, never touches content. */
  setWidgetHidden: (id: string, hidden: boolean) => void;
  /** The last delete (one widget, or every widget of a page) and where each sat, so it can be
   *  undone (R-10). One level. Entries are in ascending index order. */
  removed: { widget: WidgetModel; index: number }[] | null;
  /** Deletes widgets and keeps them for undo. Returns the deleted widgets (empty if none match). */
  removeWidgets: (ids: string[]) => WidgetModel[];
  /** Puts the last deleted widgets back at their old places. Returns them (empty if none). */
  restoreRemoved: () => WidgetModel[];
}

export const useDraftStore = create<DraftState>()((set, get) => ({
  widgets: [],
  pageLayoutId: null,
  applyPageLayout: (id) =>
    set((state) => {
      const preset = getPageLayout(id);
      return preset
        ? { pageLayoutId: preset.id, widgets: applyPresetSizes(state.widgets, preset) }
        : { pageLayoutId: null };
    }),
  loadWidgets: (widgets) => set({ widgets, pageLayoutId: null }),
  addWidget: (widget) => set((state) => ({ widgets: [...state.widgets, widget] })),
  addPageWidgets: (added) =>
    set((state) => ({ widgets: [...state.widgets, ...added], pageLayoutId: null })),
  updateWidget: (id, patch) =>
    set((state) => ({
      widgets: state.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    })),
  moveWidget: (id, position) =>
    set((state) => ({
      widgets: state.widgets.map((w) => (w.id === id ? { ...w, position } : w)),
    })),
  reorderWidget: (id, direction) => {
    const { widgets } = get();
    const from = widgets.findIndex((w) => w.id === id);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from === -1 || to < 0 || to >= widgets.length) return false;
    const next = [...widgets];
    [next[from], next[to]] = [next[to], next[from]];
    set({ widgets: next });
    return true;
  },
  setWidgetHidden: (id, hidden) =>
    set((state) => ({
      widgets: state.widgets.map((w) => (w.id === id ? { ...w, hidden } : w)),
    })),
  removed: null,
  removeWidgets: (ids) => {
    const { widgets } = get();
    const gone = new Set(ids);
    const entries = widgets.flatMap((widget, index) => (gone.has(widget.id) ? [{ widget, index }] : []));
    if (entries.length === 0) return [];
    set({ widgets: widgets.filter((w) => !gone.has(w.id)), removed: entries });
    return entries.map((entry) => entry.widget);
  },
  restoreRemoved: () => {
    const { removed, widgets } = get();
    if (!removed) return [];
    // Ascending original indices, inserted in order, rebuild the original order.
    const next = [...widgets];
    for (const { widget, index } of removed) next.splice(Math.min(index, next.length), 0, widget);
    set({ widgets: next, removed: null });
    return removed.map((entry) => entry.widget);
  },
}));
