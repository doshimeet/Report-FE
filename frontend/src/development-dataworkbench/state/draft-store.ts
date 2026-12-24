// Draft store (R-30): the widgets being edited. Zoom, viewport and selection are NOT here, they
// live in the view store and are never written to the server.

import { create } from "zustand";

import { applyPresetSizes, getPageLayout, type PageLayoutId } from "@/development-dataworkbench/domain/page-layout";
import type { PageOrientation } from "@/development-dataworkbench/domain/layout";
import { anatomyAfterEdit, withAnatomy } from "@/development-dataworkbench/domain/widget-anatomy";
import {
  withInstanceIds,
  type Point,
  type WidgetModel,
  type WidgetPatch,
} from "@/development-dataworkbench/domain/widget";
import { useSessionStore } from "@/development-dataworkbench/state/session-store";

// Every widget that enters the draft gets its anatomy (design 6.3): created by the signed-in person,
// now, at a first version. A widget that already has one keeps it. The version id is SIMULATED in
// the browser until the server mints widget versions. It also gets its readable id in the report;
// `taken` are the widgets already there.
function stamp(widgets: WidgetModel[], taken: readonly WidgetModel[] = []): WidgetModel[] {
  const { account, user: demo } = useSessionStore.getState();
  const user = account ?? demo;
  const createdBy = user ? { id: user.id, name: user.name } : null;
  const now = new Date().toISOString();
  return withInstanceIds(widgets, taken).map((w) => withAnatomy(w, createdBy, now, crypto.randomUUID()));
}

/** Every widget whose readable id is in use: the report's, and the deleted ones Undo can bring back. */
const inUse = (state: Pick<DraftState, "widgets" | "removed">) => [
  ...state.widgets,
  ...(state.removed ?? []).map((entry) => entry.widget),
];

interface DraftState {
  widgets: WidgetModel[];
  /** The report-level page layout preset, null for none (free behaviour). It is report structure
   *  that outputs depend on, so it is draft state, not view state (R-30). */
  pageLayoutId: PageLayoutId | null;
  /** A layout change (R-14). Sets the preset and rewrites each widget's size from its slot, in draft
   *  array order (hidden widgets included). Positions are never touched. Null clears the preset and
   *  leaves every size as it is. */
  applyPageLayout: (id: PageLayoutId | null) => void;
  /** Blank pages the person added: the multi-page report shows at least this many pages. A layout
   *  fact of the report, so it is draft state, not view state (R-30). */
  minPages: number;
  /** How the report's pages are turned: horizontal or vertical. A layout fact of the report, so it is
   *  draft state (R-30). */
  orientation: PageOrientation;
  setOrientation: (orientation: PageOrientation) => void;
  setMinPages: (count: number) => void;
  /** A layout change (R-14). Replaces the widgets (same ones, new order or sizes) and the number
   *  of pages kept, used by a resize and when whole pages are reordered. */
  setPages: (widgets: WidgetModel[], minPages: number) => void;
  /** Puts an edit of the report JSON in place at once (Dev mode), so it is saved as one change. The
   *  widgets it took out can be brought back with Undo. */
  applyEdit: (edit: {
    widgets: WidgetModel[];
    removed: { widget: WidgetModel; index: number }[];
    minPages: number;
    orientation: PageOrientation;
  }) => void;
  /** A layout change (R-14). Rewrites the sizes of just these widgets (one page) from the preset's
   *  slots, in the order given. Custom sizes are cleared. The report-level preset and every other
   *  widget are left as they are. */
  applyLayoutToWidgets: (ids: string[], id: PageLayoutId) => void;
  /** Puts the report content in place once the report is ready (the sample report, until a
   *  generator exists). */
  loadWidgets: (widgets: WidgetModel[]) => void;
  /** `index`: its place in the report order; absent, the end. */
  addWidget: (widget: WidgetModel, index?: number) => void;
  /** A layout change (R-14). Appends a template's widgets in order and switches the page layout off,
   *  because the template carries its own arrangement. */
  addPageWidgets: (widgets: WidgetModel[]) => void;
  updateWidget: (id: string, patch: WidgetPatch) => void;
  /** A layout change. It never creates a widget version (R-14). */
  moveWidget: (id: string, position: Point) => void;
  /** A layout change (R-14). Moves one step in the report order and clamps at the ends. Returns
   *  whether anything moved. */
  reorderWidget: (id: string, direction: "up" | "down") => boolean;
  /** A layout change (R-14). Moves one widget in the report order to just before `beforeId` (the
   *  end when null), which is how a drag and drop in a report mode lands. Page breaks keep the page
   *  structure: a widget that started a page hands the break to the widget after it, and a widget
   *  dropped in front of a page's first widget becomes that page's first widget. `startsPage`: it was
   *  dropped on a blank page at the end, so it starts that page. Returns whether anything moved. */
  moveWidgetBefore: (id: string, beforeId: string | null, startsPage?: boolean) => boolean;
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
  minPages: 0,
  // A new report starts on vertical (portrait) pages (owner request 2026-12-09). The Horizontal /
  // Vertical switch in the sub-bar still turns them.
  orientation: "portrait",
  setOrientation: (orientation) => set({ orientation }),
  setMinPages: (count) => set({ minPages: Math.max(0, count) }),
  setPages: (widgets, minPages) => set({ widgets: stamp(widgets), minPages: Math.max(0, minPages) }),
  applyEdit: ({ widgets, removed, minPages, orientation }) =>
    set((state) => ({
      widgets,
      minPages: Math.max(0, minPages),
      orientation,
      removed: removed.length > 0 ? removed : state.removed,
    })),
  applyLayoutToWidgets: (ids, id) =>
    set((state) => {
      const preset = getPageLayout(id);
      if (!preset) return state;
      const wanted = new Set(ids);
      const sized = applyPresetSizes(state.widgets.filter((w) => wanted.has(w.id)), preset);
      const updated = new Map(sized.map((widget) => [widget.id, widget]));
      return { widgets: state.widgets.map((w) => updated.get(w.id) ?? w) };
    }),
  applyPageLayout: (id) =>
    set((state) => {
      const preset = getPageLayout(id);
      return preset
        ? { pageLayoutId: preset.id, widgets: applyPresetSizes(state.widgets, preset) }
        : { pageLayoutId: null };
    }),
  loadWidgets: (widgets) => set({ widgets: stamp(widgets), pageLayoutId: null, minPages: 0 }),
  addWidget: (widget, index) =>
    set((state) => ({ widgets: state.widgets.toSpliced(index ?? state.widgets.length, 0, ...stamp([widget], inUse(state))) })),
  addPageWidgets: (added) =>
    set((state) => ({ widgets: [...state.widgets, ...stamp(added, inUse(state))], pageLayoutId: null })),
  updateWidget: (id, patch) =>
    set((state) => ({
      widgets: state.widgets.map((w) => {
        if (w.id !== id) return w;
        const next = { ...w, ...patch };
        // A content edit by the person turns generated content into user-edited. A patch that sets
        // the anatomy itself (a generation run) says what it is.
        if (!("anatomy" in patch) && w.anatomy) next.anatomy = anatomyAfterEdit(w.anatomy, patch);
        // Picking a preset size clears a custom width and height (a patch that sets them keeps them).
        if ("size" in patch && !("width" in patch) && !("height" in patch)) {
          next.width = undefined;
          next.height = undefined;
        }
        return next;
      }),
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
  moveWidgetBefore: (id, beforeId, startsPage = false) => {
    const { widgets } = get();
    const from = widgets.findIndex((w) => w.id === id);
    if (from === -1 || id === beforeId) return false;
    const moved = widgets[from];
    let rest = widgets.filter((w) => w.id !== id);
    const insertAt = beforeId === null ? rest.length : rest.findIndex((w) => w.id === beforeId);
    if (insertAt === -1) return false;
    // Dropped where it already was: nothing to do.
    if (insertAt === from && !startsPage) return false;
    // A page-starting widget leaves: the widget after it starts the page now (not for the first
    // widget of the report, whose flag has no effect).
    const following = widgets[from + 1];
    if (moved.pageBreakBefore && from > 0 && following) {
      rest = rest.map((w) => (w.id === following.id ? { ...w, pageBreakBefore: true } : w));
    }
    let placed: WidgetModel = { ...moved, pageBreakBefore: startsPage || undefined, rowBreakBefore: undefined };
    const target = rest[insertAt];
    if (target?.pageBreakBefore) {
      // In front of a page's first widget: the moved widget takes over the start of that page.
      placed = { ...placed, pageBreakBefore: true };
      rest = rest.map((w) => (w.id === target.id ? { ...w, pageBreakBefore: undefined } : w));
    }
    const next = [...rest];
    next.splice(insertAt, 0, placed);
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
