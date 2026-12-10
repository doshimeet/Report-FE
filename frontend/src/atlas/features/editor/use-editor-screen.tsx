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
import {
  applyResizeChanges,
  pageContentHeight,
  pageStride,
  freeSpotOnPage,
  reorderPages,
  resizeChanges,
  type DropPlan,
  type PageOrientation,
} from "@/atlas/domain/layout";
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
  cardToneFor,
  isDetailKind,
  createWidgetId,
  widgetHeight,
  type Point,
  type WidgetContent,
  type WidgetKind,
  type WidgetModel,
  type WidgetPatch,
  type WidgetSize,
} from "@/atlas/domain/widget";
import { GlanceNote } from "@/atlas/features/widgets/glance-note";
import { EmptySlot } from "./EmptySlot";
import { usePanes } from "./use-panes";
import { PageSheet } from "./PageSheet";
import { WidgetEditForm } from "@/atlas/features/widget-shell/WidgetEditForm";
import { WidgetShell, type WidgetActions } from "@/atlas/features/widget-shell/WidgetShell";
import {
  LIVE,
  addWidget as addLiveWidget,
  allVerified,
  claimsSummary,
  isApiType,
  retryable,
} from "@/atlas/live/backend";
import { useLiveFlow } from "@/atlas/live/use-live-flow";
import { createTemplateWidgets } from "@/atlas/registries/page-template-registry";
import {
  getWidgetDefinition,
  widgetRegistry,
} from "@/atlas/registries/widget-registry";
import { messages } from "@/atlas/platform/messages";
import { useDraftStore } from "@/atlas/state/draft-store";
import { useChatStore } from "@/atlas/state/chat-store";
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

// "Change visual" (R-10): sample widgets whose content is label and value rows can switch between
// these kinds with the same data. Key figure and map read the rows differently, and live API
// widgets carry server content, so they are left out (PROPOSED set, R-35).
const VISUAL_KINDS = [
  "bar",
  "line",
  "area",
  "pie",
  "stats",
  "datatable",
] as const satisfies readonly WidgetKind[];
type VisualKind = (typeof VISUAL_KINDS)[number];

function isVisualKind(kind: WidgetKind): kind is VisualKind {
  return VISUAL_KINDS.some((k) => k === kind);
}

function visualsFor(widget: WidgetModel): { kind: WidgetKind; label: string }[] {
  if (!isVisualKind(widget.content.kind) || isApiType(widget.content.kind)) return [];
  const own = widget.content.kind;
  return [own, ...VISUAL_KINDS.filter((k) => k !== own)].map((kind) => ({
    kind,
    label: messages.kinds[kind].label,
  }));
}

function switchVisual(widget: WidgetModel, kind: WidgetKind): WidgetContent | null {
  const content = widget.content;
  if (!isVisualKind(kind) || !isVisualKind(content.kind) || !("data" in content)) return null;
  return { kind, data: content.data.map((d) => ({ ...d })) } as WidgetContent;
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
  const minPages = useDraftStore((state) => state.minPages);
  const orientation = useDraftStore((state) => state.orientation);
  const setOrientationStore = useDraftStore((state) => state.setOrientation);
  const setMinPages = useDraftStore((state) => state.setMinPages);
  const setPages = useDraftStore((state) => state.setPages);
  const applyLayoutToWidgets = useDraftStore((state) => state.applyLayoutToWidgets);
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
  const storedPage = useViewStore((state) => state.selectedPage);
  const selectPage = useViewStore((state) => state.selectPage);
  const pageLayoutIds = useViewStore((state) => state.pageLayoutIds);
  const setPageLayoutId = useViewStore((state) => state.setPageLayoutId);
  const layoutMode = useViewStore((state) => state.layoutMode);
  const setLayoutMode = useViewStore((state) => state.setLayoutMode);
  const revealRequest = useViewStore((state) => state.revealRequest);
  const readingView = useViewStore((state) => state.readingView);
  const setReadingView = useViewStore((state) => state.setReadingView);
  const requestReveal = useViewStore((state) => state.requestReveal);
  const flow = useLiveFlow(widgets);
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
    () => computeLayout(widgets, layoutMode, { preset, placeholders: true, minPages, orientation }),
    [widgets, layoutMode, preset, minPages, orientation]
  );
  // The PDF is always the multi-page layout, whatever the editing mode is, and it holds the VISIBLE
  // widgets only: a hidden widget is excluded from outputs (R-11).
  // `outputWidgets` also carries a hidden widget's "start on a new page" onto the next visible one.
  const printWidgets = useMemo(() => outputWidgets(widgets), [widgets]);
  // The preset sets the rows per page, so the printed pages match the screen. No placeholders.
  const printLayout = useMemo(
    () => computeLayout(printWidgets, "multi", { preset, orientation }),
    [printWidgets, preset, orientation]
  );
  const hiddenCount = widgets.length - printWidgets.length;
  const printEmptyMessage =
    widgets.length === 0 ? messages.print.noWidgets : messages.print.allHidden;

  // While a resize handle is dragged, the canvas shows the report as it will be on release: the
  // widgets in the way are pushed aside live, so the growing widget never covers one.
  const [resizePreview, setResizePreview] = useState<
    { id: string; width: number; height: number } | null
  >(null);
  const previewWidgets = useMemo(
    () =>
      resizePreview
        ? applyResizeChanges(
            widgets,
            resizeChanges(widgets, layout, resizePreview.id, resizePreview.width, resizePreview.height)
          )
        : widgets,
    [widgets, layout, resizePreview]
  );
  const canvasLayout = useMemo(
    () =>
      previewWidgets === widgets
        ? layout
        : computeLayout(previewWidgets, layoutMode, { preset, placeholders: true, minPages, orientation }),
    [previewWidgets, widgets, layout, layoutMode, preset, minPages, orientation]
  );
  // The dragged widget keeps its stored size here: the canvas draws it at the pointer size itself,
  // and its handle compares the final size with the stored one to decide whether to commit.
  const canvasWidgets = useMemo(
    () =>
      resizePreview && previewWidgets !== widgets
        ? previewWidgets.map((widget) =>
            widget.id === resizePreview.id
              ? (widgets.find((original) => original.id === widget.id) ?? widget)
              : widget
          )
        : widgets,
    [previewWidgets, widgets, resizePreview]
  );

  const outline = useMemo(() => buildOutline(widgets, layout), [widgets, layout]);

  // The page selected as a whole, only while it exists (the pages change as widgets move) and a
  // report mode is on. A stale selection is treated as none.
  const selectedPage =
    layoutMode !== "freeform" && storedPage !== null && storedPage < layout.pages.length
      ? storedPage
      : null;

  const selectedWidget = widgets.find((w) => w.id === selectedId) ?? null;

  // The context of the selected page, for the Add and Properties tabs: what is on it, how much room
  // is left (the widest preset size that still fits), and its layout.
  const pageContext = useMemo(() => {
    if (selectedPage === null) return null;
    const frame = layout.pages[selectedPage];
    if (!frame) return null;
    const room =
      [...WIDGET_SIZES]
        .reverse()
        .find((size) => freeSpotOnPage(widgets, layout, selectedPage, WIDGET_WIDTH[size], WIDGET_HEIGHT)) ??
      null;
    const layoutId = pageLayoutIds[selectedPage] as PageLayoutId | undefined;
    return {
      index: selectedPage,
      total: layout.pages.length,
      widgets: frame.widgetIds.flatMap((id) => {
        const widget = widgets.find((w) => w.id === id);
        return widget
          ? [{ id, title: widget.title || messages.widget.untitled, icon: getWidgetDefinition(widget.content.kind).icon }]
          : [];
      }),
      room: room ? messages.properties.sizes[room] : null,
      layoutName: layoutId ? messages.pageLayout.presets[layoutId] : null,
      orientation: messages.editorShell.orientations[orientation],
    };
  }, [selectedPage, layout, widgets, pageLayoutIds, orientation]);

  const generateOne = flow.generateOne;
  const addAt = useCallback(
    (
      kind: WidgetKind,
      position: Point,
      onPage?: { size: WidgetSize; placement: Point }
    ): WidgetModel | null => {
      // A type of the API is added there, at the end of the last page.
      if (isApiType(kind)) {
        void addLiveWidget(kind);
        return null;
      }
      const definition = getWidgetDefinition(kind);
      const widget: WidgetModel = {
        id: createWidgetId(),
        position,
        // With a preset, a new widget takes the next slot (widgets before it, mod slot count).
        size: onPage?.size ?? (preset ? sizeForSlot(preset, widgets.length) : (definition.defaultSize ?? "half")),
        ...definition.create(),
        proposed: true,
        ...(onPage ? { placement: onPage.placement } : {}),
      };
      addWidget(widget);
      // Added onto a selected page: the page stays selected, so the next one goes there too.
      if (onPage) requestReveal(widget.id);
      else select(widget.id);
      // A data widget fills itself straight away from the request (sample data, R-37).
      // Rich text has its starter sections and needs no run either.
      if ((widget.isSample && "data" in widget.content) || widget.content.kind === "richtext") {
        generateOne(widget.id);
      }
      return widget;
    },
    [addWidget, select, requestReveal, preset, widgets.length, generateOne]
  );

  // Adds a widget onto one page of a report mode, in its first free room (it is placed there, so it
  // stays on the page). When the page is full it joins the end of the report, and that is said.
  const addToPage = useCallback(
    (kind: WidgetKind, pageIndex: number) => {
      const position = { x: ADD_ORIGIN.x, y: lowestFreeY(widgets) };
      const definition = getWidgetDefinition(kind);
      const wanted: WidgetSize = preset
        ? sizeForSlot(preset, widgets.length)
        : (definition.defaultSize ?? "half");
      const label = definition.label;
      // Some kinds start taller than the default (the map), so the room is looked for at their height.
      const draft: Partial<WidgetModel> = definition.create();
      const height = draft.height ?? WIDGET_HEIGHT;
      // The size it would have, then smaller ones, so a narrower gap still takes it.
      const sizes = WIDGET_SIZES.filter((size) => WIDGET_WIDTH[size] <= WIDGET_WIDTH[wanted]).reverse();
      for (const size of sizes) {
        const placement = freeSpotOnPage(widgets, layout, pageIndex, WIDGET_WIDTH[size], height);
        if (!placement) continue;
        addAt(kind, position, { size, placement });
        announceOutline(messages.canvas.announceAddedToPage(label, pageIndex + 1));
        return;
      }
      const added = addAt(kind, position);
      if (added) requestReveal(added.id);
      announceOutline(messages.canvas.announcePageFull(label, pageIndex + 1));
    },
    [addAt, widgets, preset, layout, announceOutline, requestReveal]
  );

  // The Add buttons (the Add tab and the dock). With a page selected in a report mode, the widget
  // goes onto that page; otherwise it joins the end of the report.
  const addWidgetStaggered = useCallback(
    (kind: WidgetKind) => {
      if (selectedPage === null || layoutMode === "freeform" || isApiType(kind)) {
        addAt(kind, { x: ADD_ORIGIN.x, y: lowestFreeY(widgets) });
        return;
      }
      addToPage(kind, selectedPage);
    },
    [addAt, addToPage, widgets, selectedPage, layoutMode]
  );

  // Dropped from the palette. Freeform: where it was dropped. A report mode: onto the page under the
  // pointer when there is one (in its first free room), else the selected page, else the end.
  const dropWidget = useCallback(
    (kind: WidgetKind, position: Point) => {
      if (layoutMode === "freeform") {
        addAt(kind, position);
        return;
      }
      const page = layout.pages.find(
        (frame) =>
          position.x >= frame.origin.x &&
          position.x <= frame.origin.x + frame.size.width &&
          position.y >= frame.origin.y &&
          position.y <= frame.origin.y + frame.size.height
      );
      if (page && !isApiType(kind)) addToPage(kind, page.index);
      else addWidgetStaggered(kind);
    },
    [layoutMode, layout.pages, addAt, addToPage, addWidgetStaggered]
  );

  const changeLayoutMode = useCallback(
    (mode: LayoutMode) => {
      if (mode === layoutMode) return;
      setLayoutMode(mode);
      // One polite announcement per change (R-19).
      const name = messages.layout.modes[mode];
      const next = computeLayout(widgets, mode, { orientation });
      setAnnouncement(
        mode === "freeform"
          ? messages.layout.announceFreeform(name)
          : messages.layout.announceReport(name, messages.layout.pages(next.pageCount))
      );
    },
    [layoutMode, setLayoutMode, widgets, orientation]
  );

  const renderPlaceholder = useCallback(() => <EmptySlot />, []);

  // Choosing a preset rewrites sizes, never positions. From freeform it also switches to the
  // multi-page report so the result is visible. One polite announcement per choice (R-19).
  const changePageLayout = useCallback(
    (id: PageLayoutId | null) => {
      // With a page selected, the layout is for that page only: its widgets take the slot sizes.
      if (selectedPage !== null && layoutMode !== "freeform") {
        const frame = layout.pages[selectedPage];
        if (!frame) return;
        if (id === null) {
          setPageLayoutId(selectedPage, null);
          setPageLayoutAnnouncement(messages.pageLayout.announceNone);
          return;
        }
        if (frame.widgetIds.length > 0) {
          applyLayoutToWidgets(
            frame.widgetIds,
            id,
            layoutMode === "multi" ? frame.index * pageStride(orientation) : 0,
            pageContentHeight(orientation)
          );
        }
        setPageLayoutId(selectedPage, id);
        setPageLayoutAnnouncement(
          messages.canvas.announceLayoutOnPage(messages.pageLayout.presets[id], selectedPage + 1)
        );
        return;
      }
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
    [
      orientation,
      pageLayoutId,
      applyPageLayout,
      layoutMode,
      setLayoutMode,
      selectedPage,
      layout.pages,
      applyLayoutToWidgets,
      setPageLayoutId,
    ]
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
      // An empty page is selected: the template's structure goes onto that page, each widget pinned
      // in its place in the grid (nothing overlaps). The page stays selected.
      const frame =
        selectedPage !== null && layoutMode !== "freeform" ? layout.pages[selectedPage] : undefined;
      if (frame && frame.widgetIds.length === 0) {
        const baseY = layoutMode === "multi" ? frame.index * pageStride(orientation) : 0;
        const placements: Point[] = [];
        template.rows.forEach((row, rowIndex) => {
          let x = 0;
          for (const slot of row) {
            placements.push({ x, y: baseY + rowIndex * (WIDGET_HEIGHT + WIDGET_GAP) });
            x += WIDGET_WIDTH[slot.size] + WIDGET_GAP;
          }
        });
        const onPage: WidgetModel[] = createTemplateWidgets(template).map((entry, index) => ({
          id: createWidgetId(),
          position: positions[index],
          size: entry.size,
          ...entry.draft,
          proposed: true,
          placement: placements[index],
        }));
        addPageWidgets(onPage);
        // The page has new content, so the layout last applied to it no longer describes it.
        setPageLayoutId(frame.index, null);
        setTemplateNote((previous) => ({
          text: messages.canvas.announceTemplateOnPage(
            messages.pageTemplate.names[id],
            frame.index + 1
          ),
          tick: previous.tick + 1,
        }));
        return;
      }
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
    [
      orientation,
      widgets,
      addPageWidgets,
      select,
      pageLayoutId,
      layoutMode,
      setLayoutMode,
      requestReveal,
      selectedPage,
      layout.pages,
      setPageLayoutId,
    ]
  );

  // The PDF of the API when it is switched on, the print of the browser otherwise.
  const { downloadPdf } = flow;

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

  // Applies a resize everywhere it reaches: the widget itself, then every widget it pushed aside (see
  // `resizeChanges`: nothing is ever covered). Returns how many other widgets moved or re-fitted.
  const applyResize = useCallback(
    (id: string, width: number, height: number, extra: WidgetPatch = {}) => {
      const current = useDraftStore.getState().widgets;
      const changes = resizeChanges(current, layout, id, width, height);
      changes.forEach((change, index) => {
        updateWidget(change.id, index === 0 ? { ...extra, ...change.patch } : change.patch);
        if (change.position) moveWidget(change.id, change.position);
      });
      // What the person sees: in a report mode the kept freeform positions are not on screen.
      const seen = changes
        .slice(1)
        .filter((change) => layoutMode === "freeform" || Object.keys(change.patch).length > 0);
      const pushed = layoutMode === "freeform" || seen.some((change) => "placement" in change.patch);
      return { count: seen.length, pushed };
    },
    [layout, layoutMode, updateWidget, moveWidget]
  );
  const resizeNote = useCallback(
    (title: string, result: { count: number; pushed: boolean }) =>
      result.pushed
        ? messages.canvas.announcePushed(title, result.count)
        : messages.canvas.announceReflowed(title, result.count),
    []
  );

  // A patch for any widget: a size patch goes through the same resize as a drag, so the
  // neighbours move aside or reflow (used by Properties and by the actions menu).
  const updateWidgetById = useCallback(
    (id: string, patch: WidgetPatch) => {
      const widget = widgets.find((w) => w.id === id);
      if (widget && (patch.size !== undefined || "width" in patch || "height" in patch)) {
        // A size patch carries the new width and height (absent means the preset width / default height).
        const width = patch.width ?? WIDGET_WIDTH[patch.size ?? widget.size];
        const height = patch.height ?? WIDGET_HEIGHT;
        // The other fields of the patch go with the widget's own change.
        const rest: WidgetPatch = { ...patch };
        delete rest.size;
        delete rest.width;
        delete rest.height;
        const result = applyResize(id, width, height, rest);
        if (result.count > 0) {
          announceOutline(resizeNote(widget.title || messages.widget.untitled, result));
        }
        return;
      }
      updateWidget(id, patch);
    },
    [widgets, applyResize, resizeNote, updateWidget, announceOutline]
  );

  const updateSelected = useCallback(
    (patch: WidgetPatch) => {
      if (selectedId) updateWidgetById(selectedId, patch);
    },
    [selectedId, updateWidgetById]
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
      if (ids.length === 0) {
        // A blank page: it goes away by lowering the number of blank pages kept.
        setMinPages(layout.pages.length - 1);
        selectPage(null);
        announceOutline(messages.canvas.announceBlankRemoved(pageNumber));
        return;
      }
      const gone = removeWidgets(ids);
      if (gone.length === 0) return;
      afterDelete(ids);
      announceOutline(
        messages.outline.announceRemovedPage(pageNumber, messages.layout.widgets(gone.length))
      );
    },
    [removeWidgets, afterDelete, announceOutline, setMinPages, layout.pages.length, selectPage]
  );

  // Selecting a page as a whole (header button on the canvas, or the outline). Selecting the same
  // page again clears it. A page and a widget are never selected together.
  const togglePage = useCallback(
    (index: number) => {
      if (useViewStore.getState().selectedPage === index) {
        select(null);
        announceOutline(messages.canvas.pageDeselected);
      } else {
        selectPage(index);
        announceOutline(messages.canvas.pageSelected(index + 1));
      }
    },
    [select, selectPage, announceOutline]
  );

  // A whole page moved to a new position (zero-based indexes), from the outline. Each page keeps its
  // widgets where they are drawn and the canvas shows the new order at once. The moved page stays
  // selected. A layout change, never a widget version (R-14).
  const movePage = useCallback(
    (from: number, to: number) => {
      const next = reorderPages(widgets, layout, from, to);
      if (!next) return;
      setPages(next.widgets, next.pageCount);
      // The layouts last applied to pages were remembered by position, so they no longer match.
      useViewStore.setState({ pageLayoutIds: {} });
      selectPage(to);
      announceOutline(messages.canvas.announcePageMoved(from + 1, to + 1));
    },
    [widgets, layout, setPages, selectPage, announceOutline]
  );

  // One blank page at the end, selected, so a template or a layout picked next goes onto it. From
  // another mode it switches to the multi-page report, where pages are shown.
  const addBlankPage = useCallback(() => {
    const current = computeLayout(widgets, "multi", { preset, minPages, orientation });
    const index = current.pages.length;
    setMinPages(index + 1);
    if (layoutMode !== "multi") setLayoutMode("multi");
    selectPage(index);
    announceOutline(messages.canvas.announceBlankAdded(index + 1));
  }, [
    widgets,
    preset,
    minPages,
    orientation,
    setMinPages,
    layoutMode,
    setLayoutMode,
    selectPage,
    announceOutline,
  ]);

  // Turning the pages (horizontal or vertical). Every page changes shape at once; placed widgets are
  // re-expressed for the new height (see `convertOrientation`). A layout change, never a widget
  // version (R-14). The layouts last applied to pages were sized for the old page, so they are forgotten.
  const changeOrientation = useCallback(
    (next: PageOrientation) => {
      if (next === orientation) return;
      setOrientationStore(next);
      useViewStore.setState({ pageLayoutIds: {} });
      announceOutline(messages.editorShell.announceOrientation(messages.editorShell.orientations[next]));
    },
    [orientation, setOrientationStore, announceOutline]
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
        selected={page.index === selectedPage}
        onSelect={(frame) => togglePage(frame.index)}
        canDelete={page.widgetIds.length > 0 || (page.index === drawnPageCount - 1 && drawnPageCount > 1)}
        onDelete={(frame) => deletePage(frame.index + 1, frame.widgetIds)}
        // The empty slots say it already, so the "no widgets yet" line would only overlap them.
        emptyText={hasPlaceholders ? "" : undefined}
      />
    ),
    [drawnPageCount, hasPlaceholders, deletePage, selectedPage, togglePage]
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
      setResizePreview(null);
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      if (!widget) return;
      const result = applyResize(id, dimensions.width, dimensions.height);
      const preset = WIDGET_SIZES.find((size) => WIDGET_WIDTH[size] === dimensions.width);
      const title = widget.title || messages.widget.untitled;
      announceOutline(
        result.count > 0
          ? resizeNote(title, result)
          : messages.canvas.announceResized(
              title,
              preset && dimensions.height === WIDGET_HEIGHT
                ? messages.properties.sizes[preset]
                : messages.canvas.dimensions(dimensions.width, dimensions.height)
            )
      );
    },
    [applyResize, resizeNote, announceOutline]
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

  // The widget's actions menu (R-10). Expand opens a larger read-only view; Refine opens the chat
  // with a request about the widget, and nothing changes until a proposal is accepted (R-12).
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const setLeftPane = panes.setLeft;
  const widgetActions = useCallback(
    (widget: WidgetModel): WidgetActions => {
      const title = widget.title || messages.widget.untitled;
      return {
        onExpand: () => setExpandedId(widget.id),
        onResize: (size) => {
          updateWidgetById(widget.id, { size, width: undefined, height: undefined });
          announceOutline(messages.widget.actions.announceResized(title, messages.properties.sizes[size]));
        },
        visuals: visualsFor(widget),
        onChangeVisual: (kind) => {
          const content = switchVisual(widget, kind);
          if (!content) return;
          updateWidget(widget.id, { content });
          announceOutline(messages.widget.actions.announceVisual(title, messages.kinds[kind].label));
        },
        onRefine: () => {
          useChatStore.getState().setDraft(messages.widget.actions.refineDraft(title));
          setLeftPane(true);
          // The chat input is drawn once the pane is open: focus it on the next frame.
          requestAnimationFrame(() => {
            document.querySelector<HTMLTextAreaElement>("[data-chat-input]")?.focus();
          });
        },
        onToggleHidden: () => {
          setWidgetHidden(widget.id, !widget.hidden);
          announceOutline(
            widget.hidden
              ? messages.widget.actions.announceShown(title)
              : messages.widget.actions.announceHidden(title)
          );
        },
      };
    },
    [updateWidgetById, updateWidget, setWidgetHidden, setLeftPane, announceOutline]
  );

  // Stable identity: the canvas memoises its nodes on this.
  const renderWidget = useCallback(
    (widget: WidgetModel, selected: boolean): ReactNode => {
      const definition = getWidgetDefinition(widget.content.kind);
      const { Body, Editor } = definition;
      const editing = editingId === widget.id;
      return (
        <WidgetShell
          tone={cardToneFor(widget.content.kind)}
          widget={widget}
          selected={selected}
          editing={editing}
          editLocked={editingId !== null}
          onStartEdit={startEdit}
          onFocusEditor={focusEditor}
          onRemove={deleteWidget}
          runStage={flow.stages[widget.id]}
          claimCount={flow.claimCount}
          onRetry={retryable(widget) ? flow.retry : undefined}
          failedReason={retryable(widget) ? undefined : messages.live.failedFinal}
          onOpenEvidence={allVerified(widget) ? openEvidence : undefined}
          actions={widgetActions(widget)}
          verifiedCount={claimsSummary(widget, flow.stages[widget.id] === "done")}
          editor={
            editing ? (
              <WidgetEditForm
                widget={widget}
                apiText={definition.apiText}
                renderContentEditor={(draft, onChange) =>
                  Editor ? <Editor widget={draft} onChange={onChange} /> : null
                }
                onSave={(patch) => saveEdit(widget.id, patch)}
                onCancel={() => cancelEdit(widget.id)}
              />
            ) : undefined
          }
        >
          {readingView === "glance" &&
          !editing &&
          isDetailKind(widget.content.kind) ? (
            <GlanceNote onShowDepth={() => setReadingView("depth")} />
          ) : (
            <Body widget={widget} />
          )}
        </WidgetShell>
      );
    },
    [
      readingView,
      setReadingView,
      editingId,
      startEdit,
      focusEditor,
      deleteWidget,
      saveEdit,
      cancelEdit,
      flow.stages,
      flow.claimCount,
      flow.retry,
      openEvidence,
      widgetActions,
    ],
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
    paletteItems: widgetRegistry.filter((entry) => isApiType(entry.kind) === LIVE),
    renderWidget,
    renderPrintWidget,
    resizeWidget,
    resizePreview: setResizePreview,
    canvasWidgets,
    canvasLayout,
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
    readingView,
    setReadingView,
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
    selectedPage,
    orientation,
    changeOrientation,
    togglePage,
    movePage,
    addBlankPage,
    pageLayoutActive: selectedPage !== null ? ((pageLayoutIds[selectedPage] as PageLayoutId | undefined) ?? null) : pageLayoutId,
    pageLayoutScope: selectedPage !== null && layoutMode !== "freeform" ? messages.pageLayout.onPageHint(selectedPage + 1) : null,
    sectionOpen,
    toggleSection,
    pageTemplates: PAGE_TEMPLATES,
    pageTemplateAnnouncement:
      templateNote.tick % 2 === 0 ? templateNote.text : `${templateNote.text}\u200b`,
    applyPageTemplate,
    downloadPdf,
    addWidget: addWidgetStaggered,
    updateSelected,
    expandedWidget: widgets.find((w) => w.id === expandedId) ?? null,
    closeExpanded: () => setExpandedId(null),
    renderExpandedBody: (widget: WidgetModel): ReactNode => {
      const { Body } = getWidgetDefinition(widget.content.kind);
      return <Body widget={widget} />;
    },
    pageContext,
    clearPageSelection: () => select(null),
  };
}
