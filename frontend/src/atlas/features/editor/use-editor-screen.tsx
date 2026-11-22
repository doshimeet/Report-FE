// The one hook for the editor screen (R-27). Components stay presentational: data comes in
// through props and intents go out through callbacks. This hook is the only thing that reads the
// stores.

import { useCallback, useMemo, useState, type ReactNode } from "react";

import { buildOutline } from "@/atlas/domain/outline";
import {
  computeLayout,
  outputWidgets,
  type LayoutMode,
  type PageFrame,
} from "@/atlas/domain/layout";
import {
  PAGE_LAYOUTS,
  getPageLayout,
  sizeForSlot,
  slotCount,
  type PageLayoutId,
} from "@/atlas/domain/page-layout";
import { pinnedSizeFits, type DropPlan } from "@/atlas/domain/layout";
import {
  PAGE_TEMPLATES,
  getPageTemplate,
  templatePositions,
  type PageTemplateId,
} from "@/atlas/domain/page-template";
import {
  WIDGET_GAP,
  WIDGET_HEIGHT,
  WIDGET_SIZES,
  WIDGET_WIDTH,
  createWidgetId,
  dimensionsPatch,
  widgetHeight,
  widgetWidth,
  type Point,
  type WidgetKind,
  type WidgetModel,
  type WidgetPatch,
} from "@/atlas/domain/widget";
import { EmptySlot } from "./EmptySlot";
import { useFlow } from "./use-flow";
import { usePanes } from "./use-panes";
import { PageSheet } from "./PageSheet";
import { WidgetEditForm } from "@/atlas/features/widget-shell/WidgetEditForm";
import { WidgetShell } from "@/atlas/features/widget-shell/WidgetShell";
import { createTemplateWidgets } from "@/atlas/registries/page-template-registry";
import {
  getWidgetDefinition,
  widgetRegistry,
} from "@/atlas/registries/widget-registry";
import { messages } from "@/atlas/platform/messages";
import { useDraftStore } from "@/atlas/state/draft-store";
import { useEvidenceStore } from "@/atlas/state/evidence-store";
import { useViewStore } from "@/atlas/state/view-store";

// PROPOSED (R-35): a widget added with the button instead of dropped lands in the left column,
// below the lowest existing widget, so it never covers another one.
const ADD_ORIGIN: Point = { x: 40, y: 40 };

// The first free y below every existing widget (same rule for the Add button and page templates).
function lowestFreeY(widgets: WidgetModel[]): number {
  return widgets.reduce(
    (edge, w) => Math.max(edge, w.position.y + widgetHeight(w) + WIDGET_GAP),
    ADD_ORIGIN.y
  );
}

export function useEditorScreen() {
  const openEvidence = useEvidenceStore((state) => state.open);
  const widgets = useDraftStore((state) => state.widgets);
  const addWidget = useDraftStore((state) => state.addWidget);
  const updateWidget = useDraftStore((state) => state.updateWidget);
  const moveWidget = useDraftStore((state) => state.moveWidget);
  const reorderWidget = useDraftStore((state) => state.reorderWidget);
  const moveWidgetBefore = useDraftStore((state) => state.moveWidgetBefore);
  const setWidgetHidden = useDraftStore((state) => state.setWidgetHidden);
  const pageLayoutId = useDraftStore((state) => state.pageLayoutId);
  const applyPageLayout = useDraftStore((state) => state.applyPageLayout);
  const addPageWidgets = useDraftStore((state) => state.addPageWidgets);
  const removeWidgets = useDraftStore((state) => state.removeWidgets);
  const restoreRemoved = useDraftStore((state) => state.restoreRemoved);
  const removed = useDraftStore((state) => state.removed);
  const editingId = useViewStore((state) => state.editingId);
  const setEditingId = useViewStore((state) => state.setEditingId);
  const sectionOpen = useViewStore((state) => state.openSections);
  const toggleSection = useViewStore((state) => state.toggleSection);
  const selectedId = useViewStore((state) => state.selectedId);
  const select = useViewStore((state) => state.select);
  const layoutMode = useViewStore((state) => state.layoutMode);
  const setLayoutMode = useViewStore((state) => state.setLayoutMode);
  const revealRequest = useViewStore((state) => state.revealRequest);
  const requestReveal = useViewStore((state) => state.requestReveal);
  const flow = useFlow(widgets);
  const { clearRun } = flow;
  const panes = usePanes();
  const [announcement, setAnnouncement] = useState("");
  const [pageLayoutAnnouncement, setPageLayoutAnnouncement] = useState("");
  // Page template announcement: one text per action (R-19). The tick flips a trailing zero-width
  // space so applying the same template twice is announced again.
  const [templateNote, setTemplateNote] = useState({ text: "", tick: 0 });
  // Outline announcements: one text per action (R-19). The tick flips a trailing zero-width space,
  // so a repeated identical text (for example "already first") is still announced again.
  const [outlineNote, setOutlineNote] = useState({ text: "", tick: 0 });
  const announceOutline = useCallback((text: string) => {
    setOutlineNote((previous) => ({ text, tick: previous.tick + 1 }));
  }, []);

  // Derived, never stored: the draft keeps freeform positions only (R-30).
  const preset = useMemo(() => getPageLayout(pageLayoutId), [pageLayoutId]);
  // With a preset, the report modes also draw its empty slots (placeholders, purely visual).
  const layout = useMemo(
    () => computeLayout(widgets, layoutMode, { preset, placeholders: true }),
    [widgets, layoutMode, preset]
  );
  // The PDF is always the multi-page layout, whatever the editing mode is, and it holds the VISIBLE
  // widgets only: a hidden widget is excluded from outputs (R-11).
  // `outputWidgets` also carries a hidden widget's "start on a new page" onto the next visible one.
  const printWidgets = useMemo(() => outputWidgets(widgets), [widgets]);
  // The preset sets the rows per page, so the printed pages match the screen. No placeholders.
  const printLayout = useMemo(
    () => computeLayout(printWidgets, "multi", { preset }),
    [printWidgets, preset]
  );
  const hiddenCount = widgets.length - printWidgets.length;
  const printEmptyMessage =
    widgets.length === 0 ? messages.print.noWidgets : messages.print.allHidden;

  const outline = useMemo(() => buildOutline(widgets, layout), [widgets, layout]);

  const selectedWidget = widgets.find((w) => w.id === selectedId) ?? null;

  const addAt = useCallback(
    (kind: WidgetKind, position: Point) => {
      const widget: WidgetModel = {
        id: createWidgetId(),
        position,
        // With a preset, a new widget takes the next slot (widgets before it, mod slot count).
        size: preset ? sizeForSlot(preset, widgets.length) : "half",
        ...getWidgetDefinition(kind).create(),
        proposed: true,
      };
      addWidget(widget);
      select(widget.id);
    },
    [addWidget, select, preset, widgets.length]
  );

  const addWidgetStaggered = useCallback(
    (kind: WidgetKind) => {
      addAt(kind, { x: ADD_ORIGIN.x, y: lowestFreeY(widgets) });
    },
    [addAt, widgets]
  );

  // In the report modes the drop position is ignored: the new widget joins the flow, last.
  const dropWidget = useCallback(
    (kind: WidgetKind, position: Point) => {
      if (layoutMode === "freeform") addAt(kind, position);
      else addWidgetStaggered(kind);
    },
    [layoutMode, addAt, addWidgetStaggered]
  );

  const changeLayoutMode = useCallback(
    (mode: LayoutMode) => {
      if (mode === layoutMode) return;
      setLayoutMode(mode);
      // One polite announcement per change (R-19).
      const name = messages.layout.modes[mode];
      const next = computeLayout(widgets, mode);
      setAnnouncement(
        mode === "freeform"
          ? messages.layout.announceFreeform(name)
          : messages.layout.announceReport(name, messages.layout.pages(next.pageCount))
      );
    },
    [layoutMode, setLayoutMode, widgets]
  );

  const renderPlaceholder = useCallback(() => <EmptySlot />, []);

  // Choosing a preset rewrites sizes, never positions. From freeform it also switches to the
  // multi-page report so the result is visible. One polite announcement per choice (R-19).
  const changePageLayout = useCallback(
    (id: PageLayoutId | null) => {
      if (id === pageLayoutId) return;
      applyPageLayout(id);
      const chosen = getPageLayout(id);
      if (!chosen) {
        setPageLayoutAnnouncement(messages.pageLayout.announceNone);
        return;
      }
      let text = messages.pageLayout.announce(
        messages.pageLayout.presets[chosen.id],
        messages.pageLayout.slots(slotCount(chosen))
      );
      if (layoutMode === "freeform") {
        setLayoutMode("multi");
        text = `${text}. ${messages.pageLayout.announceSwitched(messages.layout.modes.multi)}`;
      }
      setPageLayoutAnnouncement(text);
    },
    [pageLayoutId, applyPageLayout, layoutMode, setLayoutMode]
  );

  // Adding a page template appends a ready-made page at the end of the report. Its first widget
  // starts a new page; the active page layout is switched off (the template carries its own
  // arrangement); from freeform it also switches to the multi-page report so the page is visible.
  const applyPageTemplate = useCallback(
    (id: PageTemplateId) => {
      const template = getPageTemplate(id);
      const positions = templatePositions(template, {
        x: ADD_ORIGIN.x,
        y: lowestFreeY(widgets),
      });
      const created: WidgetModel[] = createTemplateWidgets(template).map((entry, index) => ({
        id: createWidgetId(),
        position: positions[index],
        size: entry.size,
        ...entry.draft,
        proposed: true,
        ...(index === 0 ? { pageBreakBefore: true } : {}),
      }));
      addPageWidgets(created);
      select(created[0].id);
      let text = messages.pageTemplate.announce(
        messages.pageTemplate.names[id],
        messages.layout.widgets(created.length)
      );
      if (pageLayoutId !== null) text = `${text}. ${messages.pageTemplate.announceLayoutOff}`;
      if (layoutMode === "freeform") {
        // The mode change fits the whole report, so the new page is in view without a reveal.
        setLayoutMode("multi");
        text = `${text}. ${messages.pageLayout.announceSwitched(messages.layout.modes.multi)}`;
      } else {
        requestReveal(created[0].id);
      }
      setTemplateNote((previous) => ({ text, tick: previous.tick + 1 }));
    },
    [widgets, addPageWidgets, select, pageLayoutId, layoutMode, setLayoutMode, requestReveal]
  );

  // CLIENT-SIDE STOPGAP: the real export is a server job (open contract, R-39).
  const downloadPdf = useCallback(() => {
    window.print();
  }, []);

  // The count covers every widget in the layout. The hidden count is added only when there is one.
  const widgetCountText = messages.layout.widgets(layout.widgetCount);
  const status =
    layoutMode === "freeform"
      ? ""
      : messages.layout.status(
          messages.layout.pages(layout.pageCount),
          hiddenCount > 0
            ? messages.layout.widgetsWithHidden(widgetCountText, hiddenCount)
            : widgetCountText
        );

  // Outline actions. Reordering and hiding are layout changes: no version, no content change (R-14).
  const titleOf = useCallback(
    (id: string) => {
      const widget = widgets.find((w) => w.id === id);
      return widget?.title || messages.widget.untitled;
    },
    [widgets]
  );

  const outlineSelect = useCallback(
    (id: string) => {
      select(id);
      requestReveal(id);
    },
    [select, requestReveal]
  );

  const outlineMove = useCallback(
    (id: string, direction: "up" | "down") => {
      const title = titleOf(id);
      const from = widgets.findIndex((w) => w.id === id);
      const moved = reorderWidget(id, direction);
      if (moved) {
        // Reordering by hand hands the widget back to the flow.
        updateWidget(id, { placement: undefined });
        const position = from + (direction === "up" ? 0 : 2);
        announceOutline(messages.outline.announceMoved(title, position, widgets.length));
      } else {
        announceOutline(
          direction === "up"
            ? messages.outline.announceAtStart(title)
            : messages.outline.announceAtEnd(title)
        );
      }
    },
    [widgets, titleOf, reorderWidget, updateWidget, announceOutline]
  );

  const outlineToggleHidden = useCallback(
    (id: string) => {
      const widget = widgets.find((w) => w.id === id);
      if (!widget) return;
      const hidden = !widget.hidden;
      setWidgetHidden(id, hidden);
      const title = titleOf(id);
      announceOutline(
        hidden ? messages.outline.announceHidden(title) : messages.outline.announceShown(title)
      );
    },
    [widgets, titleOf, setWidgetHidden, announceOutline]
  );

  // A pinned widget cannot grow into another pinned widget: nothing overlaps (report modes).
  const sizeFits = useCallback(
    (id: string, width: number, height: number) =>
      layoutMode === "freeform" || pinnedSizeFits(widgets, layout.positions, id, width, height),
    [layoutMode, widgets, layout.positions]
  );

  const updateSelected = useCallback(
    (patch: WidgetPatch) => {
      if (!selectedId) return;
      const widget = widgets.find((w) => w.id === selectedId);
      if (widget && (patch.size !== undefined || "width" in patch || "height" in patch)) {
        const resized = patch.size !== undefined || "width" in patch || "height" in patch;
        // A size patch carries the new width and height (absent means the preset width / default height).
        const width = resized ? (patch.width ?? WIDGET_WIDTH[patch.size ?? widget.size]) : widgetWidth(widget);
        const height = resized ? (patch.height ?? WIDGET_HEIGHT) : widgetHeight(widget);
        if (!sizeFits(selectedId, width, height)) {
          announceOutline(messages.canvas.noRoomToResize(widget.title || messages.widget.untitled));
          return;
        }
      }
      updateWidget(selectedId, patch);
    },
    [selectedId, widgets, sizeFits, updateWidget, announceOutline]
  );

  // Delete is undoable (R-10): the store keeps the last deleted widget. Used by the cross on a
  // widget and by the trash in the outline.
  const afterDelete = useCallback(
    (ids: string[]) => {
      const view = useViewStore.getState();
      if (view.selectedId && ids.includes(view.selectedId)) select(null);
      if (view.editingId && ids.includes(view.editingId)) setEditingId(null);
    },
    [select, setEditingId]
  );

  const deleteWidget = useCallback(
    (id: string) => {
      const [widget] = removeWidgets([id]);
      if (!widget) return;
      afterDelete([id]);
      announceOutline(messages.outline.announceRemoved(widget.title || messages.widget.untitled));
    },
    [removeWidgets, afterDelete, announceOutline]
  );

  // The cross on a page deletes every widget on it (undoable, R-10). The page itself is derived, so
  // it disappears with its widgets and the later pages move up.
  const deletePage = useCallback(
    (pageNumber: number, ids: string[]) => {
      const gone = removeWidgets(ids);
      if (gone.length === 0) return;
      afterDelete(ids);
      announceOutline(
        messages.outline.announceRemovedPage(pageNumber, messages.layout.widgets(gone.length))
      );
    },
    [removeWidgets, afterDelete, announceOutline]
  );

  // CLEAR CANVAS (owner: one click, no confirmation). R-10 says delete must be undoable, so the
  // widgets go through the same one-level undo as the outline's delete, and a status message with
  // an Undo stays until it is used or dismissed. The report context (request, summary) is kept.
  const [clearNoteOpen, setClearNoteOpen] = useState(false);
  const clearCanvas = useCallback(() => {
    const ids = useDraftStore.getState().widgets.map((w) => w.id);
    if (ids.length === 0) return;
    removeWidgets(ids);
    clearRun();
    afterDelete(ids);
    setClearNoteOpen(true);
  }, [removeWidgets, clearRun, afterDelete]);

  const undoDelete = useCallback(() => {
    const restored = restoreRemoved();
    if (restored.length === 0) return;
    const first = restored[0];
    select(first.id);
    requestReveal(first.id);
    announceOutline(
      restored.length === 1
        ? messages.outline.announceRestored(first.title || messages.widget.untitled)
        : messages.outline.announceRestoredMany(messages.layout.widgets(restored.length))
    );
  }, [restoreRemoved, select, requestReveal, announceOutline]);

  // The frames drawn, so a page that exists only for empty slots still reads "n of m".
  const drawnPageCount = layout.pages.length;
  const hasPlaceholders = layout.placeholders.length > 0;
  const renderPage = useCallback(
    (page: PageFrame) => (
      <PageSheet
        page={page}
        pageCount={drawnPageCount}
        onDelete={(frame) => deletePage(frame.index + 1, frame.widgetIds)}
        // The empty slots say it already, so the "no widgets yet" line would only overlap them.
        emptyText={hasPlaceholders ? "" : undefined}
      />
    ),
    [drawnPageCount, hasPlaceholders, deletePage]
  );

  // In-place editing: one widget at a time. The pencil starts it, Save commits the changed fields
  // to the draft, Cancel (or Escape) drops them. Focus returns to the pencil afterwards.
  const focusToggle = useCallback((id: string) => {
    // After the commit that closes the form has put the pencil back in place.
    window.setTimeout(() => {
      document.querySelector<HTMLElement>(`[data-edit-toggle="${CSS.escape(id)}"]`)?.focus();
    }, 0);
  }, []);

  const startEdit = useCallback(
    (id: string) => {
      select(id);
      setEditingId(id);
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      announceOutline(messages.widget.announceEditing(widget?.title || messages.widget.untitled));
    },
    [select, setEditingId, announceOutline]
  );

  const focusEditor = useCallback(() => {
    document.querySelector<HTMLElement>('article[data-editing="true"] input')?.focus();
  }, []);

  const saveEdit = useCallback(
    (id: string, patch: WidgetPatch) => {
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      if (Object.keys(patch).length > 0) updateWidget(id, patch);
      setEditingId(null);
      const title = patch.title ?? widget?.title;
      announceOutline(messages.widget.announceSaved(title || messages.widget.untitled));
      focusToggle(id);
    },
    [updateWidget, setEditingId, announceOutline, focusToggle]
  );

  const cancelEdit = useCallback(
    (id: string) => {
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      setEditingId(null);
      announceOutline(messages.widget.announceCancelled(widget?.title || messages.widget.untitled));
      focusToggle(id);
    },
    [setEditingId, announceOutline, focusToggle]
  );

  // Drag-to-resize on the canvas (right edge, bottom edge or corner) is a pointer shortcut for the
  // Size control and the Width and Height fields. Same effect: a layout change through updateWidget,
  // never a widget version (R-14). One polite announcement per commit.
  const resizeWidget = useCallback(
    (id: string, dimensions: { width: number; height: number }) => {
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      if (!widget) return;
      if (!sizeFits(id, dimensions.width, dimensions.height)) {
        announceOutline(messages.canvas.noRoomToResize(widget.title || messages.widget.untitled));
        return;
      }
      const patch = dimensionsPatch(dimensions.width, dimensions.height);
      updateWidget(id, patch);
      const preset = WIDGET_SIZES.find((size) => WIDGET_WIDTH[size] === dimensions.width);
      announceOutline(
        messages.canvas.announceResized(
          widget.title || messages.widget.untitled,
          preset && dimensions.height === WIDGET_HEIGHT
            ? messages.properties.sizes[preset]
            : messages.canvas.dimensions(dimensions.width, dimensions.height)
        )
      );
    },
    [updateWidget, sizeFits, announceOutline]
  );

  // A widget dropped in a report mode. With free room under the drop it is pinned there (no two
  // widgets overlap); with none it joins the report order next to the nearest widget and the layout
  // puts it in the next free place. A layout change, never a widget version (R-14). The outline
  // keeps the keyboard path (Alt plus arrows).
  const reorderDrop = useCallback(
    (id: string, plan: DropPlan) => {
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      if (!widget) return;
      let changed = false;
      if (plan.kind === "place") {
        const at = widget.placement;
        changed = !at || at.x !== plan.placement.x || at.y !== plan.placement.y;
        if (changed) updateWidget(id, { placement: plan.placement });
      } else {
        // No room there: the widget leaves its free place and flows in the order.
        const wasPinned = widget.placement !== undefined;
        if (wasPinned) updateWidget(id, { placement: undefined });
        changed = moveWidgetBefore(id, plan.beforeId) || wasPinned;
      }
      if (changed) {
        announceOutline(messages.canvas.announceMoved(widget.title || messages.widget.untitled));
      }
    },
    [moveWidgetBefore, updateWidget, announceOutline]
  );

  // No handle while the widget is edited in place (the form has its own Size control).
  const canResize = useCallback((widget: WidgetModel) => widget.id !== editingId, [editingId]);

  // Stable identity: the canvas memoises its nodes on this.
  const renderWidget = useCallback(
    (widget: WidgetModel, selected: boolean): ReactNode => {
      const definition = getWidgetDefinition(widget.content.kind);
      const { Body, Editor } = definition;
      const editing = editingId === widget.id;
      return (
        <WidgetShell
          widget={widget}
          selected={selected}
          editing={editing}
          editLocked={editingId !== null}
          onStartEdit={startEdit}
          onFocusEditor={focusEditor}
          onRemove={deleteWidget}
          runStage={flow.stages[widget.id]}
          claimCount={flow.claimCount}
          onRetry={flow.retry}
          onOpenEvidence={openEvidence}
          editor={
            editing ? (
              <WidgetEditForm
                widget={widget}
                renderContentEditor={(draft, onChange) =>
                  Editor ? <Editor widget={draft} onChange={onChange} /> : null
                }
                onSave={(patch) => saveEdit(widget.id, patch)}
                onCancel={() => cancelEdit(widget.id)}
              />
            ) : undefined
          }
        >
          <Body widget={widget} />
        </WidgetShell>
      );
    },
    [editingId, startEdit, focusEditor, deleteWidget, saveEdit, cancelEdit, flow.stages, flow.claimCount, flow.retry, openEvidence]
  );

  // The print copy has no controls.
  const renderPrintWidget = useCallback((widget: WidgetModel, selected: boolean): ReactNode => {
    const { Body } = getWidgetDefinition(widget.content.kind);
    return (
      <WidgetShell widget={widget} selected={selected}>
        <Body widget={widget} />
      </WidgetShell>
    );
  }, []);

  // The message shows only while the canvas is still empty and the cleared widgets can come back.
  const clearNote =
    clearNoteOpen && widgets.length === 0 && removed
      ? messages.clearCanvas.cleared(messages.layout.widgets(removed.length))
      : null;
  const undoClear = useCallback(() => {
    undoDelete();
    setClearNoteOpen(false);
    // The Undo button disappears, so focus goes to the control that started the clear.
    window.setTimeout(() => {
      document.querySelector<HTMLElement>("[data-clear-canvas]")?.focus();
    }, 0);
  }, [undoDelete]);

  return {
    clearCanvas,
    clearNote,
    undoClear,
    dismissClearNote: () => setClearNoteOpen(false),
    flow,
    panes,
    widgets,
    selectedId,
    selectedWidget,
    paletteItems: widgetRegistry,
    renderWidget,
    renderPrintWidget,
    resizeWidget,
    reorderDrop,
    canResize,
    deleteWidget,
    undoDelete,
    removedNotice: removed
      ? removed.length === 1
        ? messages.outline.removedNotice(removed[0].widget.title || messages.widget.untitled)
        : messages.outline.removedMany(messages.layout.widgets(removed.length))
      : null,
    deletePage,
    editingId,
    select,
    moveWidget,
    dropWidget,
    layoutMode,
    layout,
    printWidgets,
    printLayout,
    printEmptyMessage,
    outline,
    outlineSelect,
    outlineMove,
    outlineToggleHidden,
    outlineAnnouncement: outlineNote.tick % 2 === 0 ? outlineNote.text : `${outlineNote.text}\u200b`,
    revealRequest,
    iconFor: (kind: WidgetKind) => getWidgetDefinition(kind).icon,
    status,
    announcement,
    changeLayoutMode,
    renderPage,
    placeholders: layout.placeholders,
    renderPlaceholder,
    pageLayouts: PAGE_LAYOUTS,
    pageLayoutId,
    pageLayoutAnnouncement,
    changePageLayout,
    sectionOpen,
    toggleSection,
    pageTemplates: PAGE_TEMPLATES,
    pageTemplateAnnouncement:
      templateNote.tick % 2 === 0 ? templateNote.text : `${templateNote.text}\u200b`,
    applyPageTemplate,
    downloadPdf,
    addWidget: addWidgetStaggered,
    updateSelected,
  };
}
