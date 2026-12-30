// The one hook for the editor screen (R-27). Components stay presentational: data comes in
// through props and intents go out through callbacks. This hook is the only thing that reads the
// stores.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { sectionOf } from "@/development-dataworkbench/domain/report-sections";
import { buildOutline } from "@/development-dataworkbench/domain/outline";
import {
  computeLayout,
  outputWidgets,
  reorderPages,
  resizeLimits,
  resizeReport,
  spotOnPage,
  type LayoutMode,
  type PageFrame,
  type PageOrientation,
  type ReorderTarget,
  type ResizeEdge,
} from "@/development-dataworkbench/domain/layout";
import {
  PAGE_LAYOUTS,
  getPageLayout,
  sizeForSlot,
  slotCount,
  type PageLayoutId,
} from "@/development-dataworkbench/domain/page-layout";
import {
  PAGE_TEMPLATES,
  getPageTemplate,
  templatePositions,
  type PageTemplateId,
} from "@/development-dataworkbench/domain/page-template";
import {
  WIDGET_HEIGHT,
  WIDGET_SIZES,
  WIDGET_WIDTH,
  createWidgetId,
  ADD_ORIGIN,
  lowestFreeY,
  isElement,
  startHeight,
  widgetHeight,
  widgetWidth,
  type Point,
  type WidgetContent,
  type LiveKind,
  type WidgetKind,
  type WidgetModel,
  type WidgetPatch,
  type WidgetSize,
} from "@/development-dataworkbench/domain/widget";
import { EmptySlot } from "./EmptySlot";
import { usePanes } from "./use-panes";
import { useReportExport } from "./export/use-report-export";
import { useEdgeEditing, useEdgesOfReport } from "./use-page-edges";
import { leaveEdge, pickEdge } from "@/development-dataworkbench/state/page-edges-store";
import type { EdgeSlot } from "@/development-dataworkbench/domain/page-edges";
import { PageSheet } from "./PageSheet";
import { WidgetBody } from "@/development-dataworkbench/features/editor/WidgetBody";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { WidgetShell, type WidgetActions } from "@/development-dataworkbench/features/widget-shell/WidgetShell";
import {
  LIVE,
  addStructure,
  addWidget as addLiveWidget,
  allVerified,
  change,
  claimsSummary,
  isApiType,
  refineRefusal,
  retryable,
  useLive,
} from "@/development-dataworkbench/live/backend";
import { isBusy } from "@/development-dataworkbench/domain/generation";
import { LIVE_DESIGNS, isLiveDesign, type LiveDesign } from "@/development-dataworkbench/live/designs";
import { useElementFocus } from "@/development-dataworkbench/live/element-focus";
import { withElement } from "@/development-dataworkbench/live/LiveWidget";
import { listOfText, textStyleOf, toggleListOf } from "@/development-dataworkbench/live/text-content";
import { toggleFieldList, typedFieldOf } from "@/development-dataworkbench/features/widget-shell/typed-field";
import type { CombinedContent, TextContent } from "@/development-dataworkbench/services";
import { useLiveFlow } from "@/development-dataworkbench/live/use-live-flow";
import { createTemplateWidgets } from "@/development-dataworkbench/registries/page-template-registry";
import {
  getWidgetDefinition,
  widgetRegistry,
} from "@/development-dataworkbench/registries/widget-registry";
import { VISUAL_KINDS, isVisualKind, switchVisualContent } from "@/development-dataworkbench/domain/visual";
import {
  moveSection,
  resolvedSectionStyle,
  setSectionRemoved,
  setSectionStyle,
  visibleSections,
  type SectionId,
  type SectionStyle,
} from "@/development-dataworkbench/domain/widget-sections";
import { withStyle } from "@/development-dataworkbench/domain/rich-text";
import { ElementShell } from "@/development-dataworkbench/features/widget-shell/ElementShell";
import { elementCaption, isPlainText } from "@/development-dataworkbench/features/widget-shell/element-caption";
import { ElementMenu } from "./ElementMenu";
import type { FormatTarget } from "./SectionFormatBar";
import { messages } from "@/development-dataworkbench/platform/messages";
import { pendingFor, useProposalStore } from "@/development-dataworkbench/state/proposal-store";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useEvidenceStore } from "@/development-dataworkbench/state/evidence-store";
import type { Pressed } from "@/development-dataworkbench/features/widget-shell/double-click";
import { useViewStore } from "@/development-dataworkbench/state/view-store";
import { SeenChartsContext } from "@/components/ui/charts/static-charts";
import { kindsOf, type WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";
import type { SavedWidget } from "@/development-dataworkbench/state/saved-widgets-store";

/** A kind added through the API: one of its types, or with the API on one of the designs it fills. */
function isLiveEntry(kind: WidgetKind): kind is LiveKind | LiveDesign {
  return isApiType(kind) || (LIVE && isLiveDesign(kind));
}

function visualsFor(widget: WidgetModel): { type: WidgetKind; label: string }[] {
  if (!isVisualKind(widget.content.type) || isApiType(widget.content.type)) return [];
  const own = widget.content.type;
  return [own, ...VISUAL_KINDS.filter((k) => k !== own)].map((kind) => ({
    type: kind,
    label: messages.kinds[kind].label,
  }));
}

function switchVisual(widget: WidgetModel, kind: WidgetKind): WidgetContent | null {
  return switchVisualContent(widget.content, kind);
}

// Widgets whose content is the person's own text, typed on the card in edit mode.
const TYPEABLE_KINDS: ReadonlySet<WidgetKind> = new Set<WidgetKind>(["text", "richtext", "narrative"]);

// What can be added. With the API on, the designs the API's data can fill (designs.ts), in their order.
// Each is an element: a widget is one or more of them, which the person builds (owner request 2026-12-20).
const ADD_ELEMENTS = LIVE
  ? LIVE_DESIGNS.map((kind) => getWidgetDefinition(kind))
  : widgetRegistry.filter((entry) => !isApiType(entry.type));

export function useEditorScreen() {
  const openEvidence = useEvidenceStore((state) => state.open);
  const widgets = useDraftStore((state) => state.widgets);
  const proposals = useProposalStore((state) => state.proposals);
  const reportStatus = useLive((state) => state.report?.status);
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
  const selectedSection = useViewStore((state) => state.selectedSection);
  const selectSection = useViewStore((state) => state.selectSection);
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
  const seenIds = useViewStore((state) => state.seenIds);
  const flow = useLiveFlow(widgets);
  // No widget can be added while a report is being made (owner request 2026-12-14): the API's plan or
  // generation, the sample run, or any widget still fetching its data.
  const building = useLive((state) => state.building);
  const reportPages = useLive((state) => state.report?.pages);
  const addLocked =
    building !== null || flow.generate.running || Object.values(flow.stages).some((stage) => isBusy(stage));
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
  const hiddenCount = widgets.filter((widget) => widget.hidden).length;
  const printEmptyMessage =
    widgets.length === 0 ? messages.print.noWidgets : messages.print.allHidden;

  // While a resize handle is dragged, the canvas shows the report as it will be on release: the
  // widgets around it are resized live, and the next page's move up when there is room.
  const [resizePreview, setResizePreview] = useState<
    { id: string; width: number; height: number; edge: ResizeEdge } | null
  >(null);
  const previewWidgets = useMemo(
    () =>
      resizePreview
        ? resizeReport(widgets, layout, resizePreview.id, resizePreview, true)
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
        .find((size) => spotOnPage(widgets, layout, selectedPage, size, WIDGET_HEIGHT)) ??
      null;
    const layoutId = pageLayoutIds[selectedPage] as PageLayoutId | undefined;
    return {
      index: selectedPage,
      total: layout.pages.length,
      widgets: frame.widgetIds.flatMap((id) => {
        const widget = widgets.find((w) => w.id === id);
        return widget
          ? [{ id, title: widget.title || messages.widget.untitled, icon: getWidgetDefinition(widget.content.type).icon }]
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
      onPage?: { size: WidgetSize; index: number; startsPage: boolean }
    ): WidgetModel | null => {
      // With the API on, a type or design of the API is added there, at the end of the last page.
      if (isLiveEntry(kind)) {
        void addLiveWidget(kind);
        return null;
      }
      const definition = getWidgetDefinition(kind);
      const widget: WidgetModel = {
        id: createWidgetId(),
        position,
        // With a preset, a new widget takes the next slot (widgets before it, mod slot count).
        size: onPage?.size ?? (preset ? sizeForSlot(preset, widgets.length) : (definition.defaultSize ?? "half")),
        height: startHeight(kind),
        ...definition.create(),
        proposed: definition.ownContent ? undefined : true,
        ...(onPage?.startsPage ? { pageBreakBefore: true } : {}),
      };
      addWidget(widget, onPage?.index);
      // Added onto a selected page: the page stays selected, so the next one goes there too.
      if (onPage) requestReveal(widget.id);
      else select(widget.id);
      // A data widget fills itself straight away from the request (sample data, R-37).
      // Rich text has its starter sections and needs no run either.
      if ((widget.isSample && "data" in widget.content) || widget.content.type === "richtext") {
        generateOne(widget.id);
      }
      return widget;
    },
    [addWidget, select, requestReveal, preset, widgets.length, generateOne]
  );

  // Adds a widget onto one page of a report mode, after the widgets already there. When the page is
  // full it joins the end of the report, and that is said.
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
      const height = draft.height ?? startHeight(kind);
      // The size it would have, then smaller ones, so a narrower gap still takes it.
      const sizes = WIDGET_SIZES.filter((size) => WIDGET_WIDTH[size] <= WIDGET_WIDTH[wanted]).reverse();
      for (const size of sizes) {
        const spot = spotOnPage(widgets, layout, pageIndex, size, height);
        if (!spot) continue;
        addAt(kind, position, { size, ...spot });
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
      if (addLocked) return;
      if (selectedPage === null || layoutMode === "freeform" || isLiveEntry(kind)) {
        addAt(kind, { x: ADD_ORIGIN.x, y: lowestFreeY(widgets) });
        return;
      }
      addToPage(kind, selectedPage);
    },
    [addAt, addToPage, widgets, selectedPage, layoutMode, addLocked]
  );

  // A widget the person built and saved: the API makes it at the end of the report.
  const addSaved = useCallback(
    (widget: SavedWidget) => {
      if (!addLocked) void addStructure(widget);
    },
    [addLocked]
  );

  // A widget template the person configured: each element shows the indicator chosen for it.
  const addConfigured = useCallback(
    ({ title, elements }: Omit<WidgetStructure, "id">) => {
      if (!addLocked) void addStructure({ title, elements: kindsOf({ elements }), parts: elements });
    },
    [addLocked]
  );

  // Dropped from the palette. Freeform: where it was dropped. A report mode: onto the page under the
  // pointer when there is one (in its first free room), else the selected page, else the end.
  const dropWidget = useCallback(
    (kind: WidgetKind, position: Point) => {
      if (addLocked) return;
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
      if (page && !isLiveEntry(kind)) addToPage(kind, page.index);
      else addWidgetStaggered(kind);
    },
    [layoutMode, layout.pages, addAt, addToPage, addWidgetStaggered, addLocked]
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
          applyLayoutToWidgets(frame.widgetIds, id);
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

  // Adding a page template appends its widgets at the end of the report, filling the last page before
  // the next one starts (owner request 2026-12-12). With an empty page selected they start that page.
  // The active page layout is switched off (the template carries its own
  // arrangement); from freeform it also switches to the multi-page report so the page is visible.
  const applyPageTemplate = useCallback(
    (id: PageTemplateId) => {
      const template = getPageTemplate(id);
      const positions = templatePositions(template, {
        x: ADD_ORIGIN.x,
        y: lowestFreeY(widgets),
      });
      const frame =
        selectedPage !== null && layoutMode !== "freeform" ? layout.pages[selectedPage] : undefined;
      const blank = frame?.widgetIds.length === 0 ? frame : undefined;
      const created: WidgetModel[] = createTemplateWidgets(template).map((entry, index) => ({
        id: createWidgetId(),
        position: positions[index],
        size: entry.size,
        ...entry.draft,
        template: id,
        proposed: getWidgetDefinition(entry.draft.content.type).ownContent ? undefined : true,
        ...(index === 0 && blank && widgets.length > 0 ? { pageBreakBefore: true } : {}),
      }));
      addPageWidgets(created);
      if (blank) {
        // The page stays selected. The layout last applied to it no longer describes it.
        setPageLayoutId(blank.index, null);
        setTemplateNote((previous) => ({
          text: messages.canvas.announceTemplateOnPage(messages.pageTemplate.names[id], blank.index + 1),
          tick: previous.tick + 1,
        }));
        return;
      }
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

  // Download as PDF, Word or PowerPoint, from the same document structure as the printed PDF.
  const { id: edgesId, chosen: chosenEdges } = useEdgesOfReport();
  const reportExport = useReportExport({
    widgets: printWidgets,
    layout: printLayout,
    versionNumber: flow.finalise.version?.number ?? null,
    edges: chosenEdges,
  });
  const { edges } = reportExport.doc;
  const { focus: edgeFocus, target: edgeTarget, setText: setEdgeText, reset: resetEdges } = useEdgeEditing(edgesId, edges);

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
        updateWidget(id, { rowBreakBefore: undefined });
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

  // Applies a resize everywhere it reaches: the widget itself, the widgets around it, and the next
  // page's when there is room for them (see `resizeReport`). Returns how many others changed.
  const applyResize = useCallback(
    (id: string, width: number, height: number, extra: WidgetPatch = {}, edge?: ResizeEdge) => {
      if (Object.keys(extra).length > 0) updateWidget(id, extra);
      const current = useDraftStore.getState().widgets;
      const next = resizeReport(current, layout, id, { width, height, edge });
      const before = layout.pages.filter((page) => page.widgetIds.length > 0).length;
      // Blank pages the person added stay; a page this emptied goes.
      const filled = computeLayout(next, "multi", { orientation }).pageCount;
      setPages(next, Math.min(minPages, filled + Math.max(0, layout.pages.length - before)));
      // What the person sees: in a report mode the kept freeform positions are not on screen.
      const count = next.filter((widget, index) => {
        const old = current[index];
        if (widget.id === id || widget === old) return false;
        return (
          layoutMode === "freeform" ||
          widgetWidth(widget) !== widgetWidth(old) ||
          widgetHeight(widget) !== widgetHeight(old)
        );
      }).length;
      return { count, pushed: layoutMode === "freeform" };
    },
    [layout, layoutMode, minPages, orientation, setPages, updateWidget]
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
        // A single element has no default height: a new width alone leaves it as high as it was.
        const keeps = !("height" in patch) && isElement(widget.content.type);
        const height = patch.height ?? (keeps ? widgetHeight(widget) : WIDGET_HEIGHT);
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

  // Undo is offered right after a clear or a delete, until the report changes again or it is dismissed.
  const [undoNote, setUndoNote] = useState<{ cleared: boolean; widgets: WidgetModel[] } | null>(null);
  const deleteWidget = useCallback(
    (id: string) => {
      const [widget] = removeWidgets([id]);
      if (!widget) return;
      afterDelete([id]);
      announceOutline(messages.outline.announceRemoved(widget.title || messages.widget.untitled));
      setUndoNote({ cleared: false, widgets: useDraftStore.getState().widgets });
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
      // The page goes with its widgets: no blank page is left in its place.
      setMinPages(Math.min(minPages, Math.max(1, layout.pages.length - 1)));
      afterDelete(ids);
      announceOutline(
        messages.outline.announceRemovedPage(pageNumber, messages.layout.widgets(gone.length))
      );
    },
    [removeWidgets, afterDelete, announceOutline, setMinPages, minPages, layout.pages.length, selectPage]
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
      setPages(next, minPages);
      // The layouts last applied to pages were remembered by position, so they no longer match.
      useViewStore.setState({ pageLayoutIds: {} });
      selectPage(to);
      announceOutline(messages.canvas.announcePageMoved(from + 1, to + 1));
    },
    [widgets, layout, minPages, setPages, selectPage, announceOutline]
  );

  // The workspace starts on a blank canvas (owner request 2026-12-10): one empty page in the
  // multi-page view, ready for a template, a layout or widgets. Once, and only on an empty draft.
  const startedBlank = useRef(false);
  useEffect(() => {
    if (startedBlank.current) return;
    startedBlank.current = true;
    if (widgets.length > 0 || minPages > 0) return;
    setMinPages(1);
    setLayoutMode("multi");
  }, [widgets.length, minPages, setMinPages, setLayoutMode]);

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

  // Turning the pages (horizontal or vertical). Every page changes shape at once and the
  // widgets fill the new pages. A layout change, never a widget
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
  const clearCanvas = useCallback(() => {
    const ids = useDraftStore.getState().widgets.map((w) => w.id);
    if (ids.length === 0) return;
    removeWidgets(ids);
    clearRun();
    afterDelete(ids);
    setUndoNote({ cleared: true, widgets: useDraftStore.getState().widgets });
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
  // What each page is about, where the API holds a report whose sections name its parts.
  const pageTitles = useMemo(() => {
    if (!widgets.some(sectionOf)) return null;
    const inSections = new Set(widgets.filter(sectionOf).map((widget) => widget.id));
    return { inSections, titleOf: new Map((reportPages ?? []).flatMap((page) => page.widgets.map((widget) => [widget.id, page.title] as const))) };
  }, [widgets, reportPages]);
  const renderPage = useCallback(
    (page: PageFrame) => (
      <PageSheet
        page={page}
        edges={edges}
        editing={{
          typing: edgeFocus?.page === page.index ? edgeFocus.slot : null,
          onPick: (slot: EdgeSlot) => {
            // One thing at a time has the format bar.
            if (useViewStore.getState().selectedId !== null) select(null);
            pickEdge(slot, page.index);
          },
          onText: setEdgeText,
          onDone: leaveEdge,
        }}
        pageCount={drawnPageCount}
        title={page.widgetIds.map((id) => (pageTitles?.inSections.has(id) ? undefined : pageTitles?.titleOf.get(id))).find(Boolean)}
        sections={page.widgetIds.length > 0 && page.widgetIds.every((id) => pageTitles?.inSections.has(id))}
        selected={page.index === selectedPage}
        onSelect={(frame) => togglePage(frame.index)}
        canDelete={page.widgetIds.length > 0 || (page.index === drawnPageCount - 1 && drawnPageCount > 1)}
        onDelete={(frame) => deletePage(frame.index + 1, frame.widgetIds)}
        // The empty slots say it already, so the "no widgets yet" line would only overlap them.
        emptyText={hasPlaceholders ? "" : undefined}
      />
    ),
    [drawnPageCount, hasPlaceholders, pageTitles, deletePage, selectedPage, togglePage, edges, edgeFocus, setEdgeText, select]
  );

  // In-place editing: one widget at a time. The pencil starts it, Save commits the changed fields
  // to the draft, Cancel (or Escape) drops them. Focus returns to the pencil afterwards.
  const focusToggle = useCallback((id: string) => {
    // After the commit that closes the form has put the pencil back in place.
    window.setTimeout(() => {
      const at = CSS.escape(id);
      document.querySelector<HTMLElement>(`[data-edit-toggle="${at}"], [data-widget-actions="${at}"]`)?.focus();
    }, 0);
  }, []);

  // Edit mode (owner request 2026-12-11, Canva-style): the pencil, or a double click on a section,
  // makes the widget's text typeable in place, with the format bar over the canvas. No form and no
  // Save: each field applies as it loses focus. The pressed pencil, Escape, or selecting something
  // else leaves edit mode.
  const startEdit = useCallback(
    (id: string) => {
      select(id);
      setEditingId(id);
      const view = useViewStore.getState();
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      // A single element has no title to type into.
      if (widget && isElement(widget.content.type)) selectSection("content");
      else if (view.selectedSection === null) selectSection("title");
      announceOutline(messages.widget.announceEditing(widget?.title || messages.widget.untitled));
    },
    [select, setEditingId, selectSection, announceOutline]
  );

  // A click on a text starts typing at the point of the click (owner request 2026-12-20).
  const clickedAt = useRef<{ x: number; y: number } | null>(null);
  const startText = useCallback(
    (id: string, point?: { x: number; y: number }) => {
      clickedAt.current = point ?? null;
      startEdit(id);
    },
    [startEdit]
  );

  const doneEdit = useCallback(
    (id: string) => {
      // A field still focused applies its text first (its blur runs before edit mode ends).
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.closest(`[data-editing-widget="${id}"]`)) active.blur();
      setEditingId(null);
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      announceOutline(messages.widget.announceDone(widget?.title || messages.widget.untitled));
      focusToggle(id);
    },
    [setEditingId, announceOutline, focusToggle]
  );

  // Picking a chart's or a table's content shows its data editor in the right sidebar (owner request
  // 2026-12-11): the top bar is for text only. Scrolled into view, without taking focus.
  useEffect(() => {
    if (selectedSection !== "content" || selectedId === null) return;
    const widget = useDraftStore.getState().widgets.find((w) => w.id === selectedId);
    if (!widget || TYPEABLE_KINDS.has(widget.content.type)) return;
    const timer = window.setTimeout(() => {
      document
        .getElementById("widget-content-editor")
        ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [selectedSection, selectedId]);

  const editText = useCallback(
    (id: string, patch: WidgetPatch) => {
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      // Text typed into a proposed text widget is its content: the widget is no longer a placeholder.
      const filled = widget?.proposed && "content" in patch ? { proposed: false } : {};
      updateWidget(id, { ...patch, ...filled });
    },
    [updateWidget]
  );

  // Selecting another widget or a page leaves edit mode.
  useEffect(() => {
    if (editingId !== null && selectedId !== editingId) setEditingId(null);
  }, [editingId, selectedId, setEditingId]);

  // In edit mode, picking a section (on the card, in the format bar or in Properties) puts the caret
  // in its first field, unless focus is already inside that section.
  useEffect(() => {
    if (editingId === null || selectedSection === null) return;
    // After the canvas and the panel have settled their own focus.
    const timer = window.setTimeout(() => {
      const frame = document.querySelector<HTMLElement>(
        `[data-editing-widget="${editingId}"] [data-section="${selectedSection}"]`
      );
      if (!frame || frame.contains(document.activeElement)) return;
      const field = frame.querySelector<HTMLElement>("[data-inline-text]");
      if (!field) return;
      field.focus();
      // Caret where the text was clicked, or else at the end.
      const point = clickedAt.current;
      clickedAt.current = null;
      const clicked = point ? document.caretRangeFromPoint?.(point.x, point.y) : null;
      const range = clicked && field.contains(clicked.startContainer) ? clicked : document.createRange();
      if (range !== clicked) {
        range.selectNodeContents(field);
        range.collapse(false);
      }
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [editingId, selectedSection]);

  // Drag-to-resize on the canvas (right edge, bottom edge or corner) is a pointer shortcut for the
  // Size control and the Width and Height fields. Same effect: a layout change through updateWidget,
  // never a widget version (R-14). One polite announcement per commit.
  const resizeWidget = useCallback(
    (id: string, dimensions: { width: number; height: number; edge: ResizeEdge }) => {
      setResizePreview(null);
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      if (!widget) return;
      const result = applyResize(id, dimensions.width, dimensions.height, {}, dimensions.edge);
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

  // The largest size each edge of a widget can be pulled to, so it stops at the edge of its page.
  const limitsOf = useCallback(
    (id: string, edge: ResizeEdge) => resizeLimits(widgets, layout, id, edge),
    [widgets, layout]
  );

  // A widget dropped in a report mode joins the report order next to the nearest widget, or starts
  // the blank page it was dropped on, and the pages fill again. A layout change, never a widget
  // version (R-14). The outline keeps the keyboard path (Alt plus arrows).
  const reorderDrop = useCallback(
    (id: string, target: ReorderTarget) => {
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      if (!widget || !moveWidgetBefore(id, target.beforeId, target.startsPage)) return;
      announceOutline(messages.canvas.announceMoved(widget.title || messages.widget.untitled));
    },
    [moveWidgetBefore, announceOutline]
  );

  // No handle while the widget is edited in place (the form has its own Size control).
  const canResize = useCallback((widget: WidgetModel) => widget.id !== editingId, [editingId]);

  // Widget sections (owner request 2026-12-11, Canva-style): the order, removal and formatting of
  // a widget's title, description, content and source. Presentation only: never a content edit,
  // so a generated widget stays generated (widget-anatomy isContentPatch). Each change is announced
  // (R-19).
  const moveSectionOf = useCallback(
    (widgetId: string, id: SectionId, direction: "up" | "down") => {
      const widget = widgets.find((w) => w.id === widgetId);
      if (!widget) return;
      const next = moveSection(widget.sections, id, direction);
      if (!next) return;
      updateWidget(widgetId, { sections: next });
      const visible = visibleSections(next);
      announceOutline(
        messages.sections.announceMoved(messages.sections.names[id], visible.indexOf(id) + 1, visible.length),
      );
    },
    [widgets, updateWidget, announceOutline],
  );
  const setSectionRemovedOf = useCallback(
    (widgetId: string, id: SectionId, removed: boolean) => {
      const widget = widgets.find((w) => w.id === widgetId);
      if (!widget) return;
      updateWidget(widgetId, { sections: setSectionRemoved(widget.sections, id, removed) });
      if (removed && selectedSection === id) selectSection(null);
      announceOutline(
        removed
          ? messages.sections.announceRemoved(messages.sections.names[id])
          : messages.sections.announceRestored(messages.sections.names[id]),
      );
    },
    [widgets, updateWidget, announceOutline, selectedSection, selectSection],
  );
  const styleSectionOf = useCallback(
    (widgetId: string, id: SectionId, patch: SectionStyle) => {
      const widget = widgets.find((w) => w.id === widgetId);
      if (!widget) return;
      updateWidget(widgetId, { sections: setSectionStyle(widget.sections, id, patch) });
    },
    [widgets, updateWidget],
  );

  // What the top text bar formats (owner request 2026-12-11): the picked text part of the selected
  // widget. A title or source, a text on its own or the one picked inside a widget, or a Rich text section.
  // Null for anything else (a chart's or a table's content, or nothing picked): then there is no bar.
  const selectedBlockId = useViewStore((state) => state.selectedBlockId);
  const selectBlock = useViewStore((state) => state.selectBlock);
  const pickedElement = useElementFocus((state) => state.focus);
  const formatTarget = useMemo((): FormatTarget | null => {
    const widget = widgets.find((w) => w.id === selectedId);
    if (!widget) return null;
    if ("api" in widget.content && (selectedSection === null || selectedSection === "content")) {
      // Its format and its lists are saved with the text (owner request 2026-12-23).
      const { api } = widget.content;
      const combined = api.type === "combined" ? (api.content as CombinedContent | null) : null;
      const at = combined && pickedElement?.widgetId === widget.id ? pickedElement.at : -1;
      const element = combined ? combined.elements[at] : api;
      if (reportStatus !== "draft" || element?.type !== "narrative" || !element.content) return null;
      const text = element.content as TextContent;
      const save = (next: TextContent) => change(widget.id, { content: combined ? withElement(combined, at, next) : next });
      return {
        label: messages.sections.bodyLabel,
        style: textStyleOf(widget, text),
        apply: (patch) => save({ ...text, style: { ...textStyleOf(widget, text), ...patch } }),
        list: {
          type: listOfText(text),
          // While it is typed, the lines of the selection. Otherwise the whole text.
          toggle: (kind) => {
            const field = typedFieldOf(widget.id);
            if (field) toggleFieldList(field, kind);
            else save(toggleListOf(text, kind));
          },
        },
      };
    }
    if (isPlainText(widget) && widget.content.type !== "richtext") {
      return {
        label: messages.sections.bodyLabel,
        style: resolvedSectionStyle(widget.sections, "content"),
        apply: (patch) => styleSectionOf(widget.id, "content", patch),
      };
    }
    if (selectedSection === null) return null;
    if (!visibleSections(widget.sections).includes(selectedSection)) return null;
    // Of the other single elements, only rich text has parts to pick for the bar.
    if (isElement(widget.content.type) && (widget.content.type !== "richtext" || selectedSection !== "content")) return null;
    if (selectedSection !== "content") {
      return {
        label: messages.sections.names[selectedSection],
        style: resolvedSectionStyle(widget.sections, selectedSection),
        apply: (patch) => styleSectionOf(widget.id, selectedSection, patch),
      };
    }
    if (widget.content.type === "richtext") {
      const blocks = widget.content.blocks;
      const index = blocks.findIndex((b) => b.id === selectedBlockId);
      if (index < 0) return null;
      const block = blocks[index];
      return {
        label: messages.richText.sectionLabel(index + 1),
        style: {
          size: block.style.size,
          family: block.style.family,
          bold: block.style.bold,
          italic: block.style.italic,
          align: block.style.align,
          color: block.style.color,
        },
        apply: (patch) =>
          updateWidget(widget.id, {
            content: {
              type: "richtext",
              blocks: blocks.map((b) => (b.id === block.id ? withStyle(b, patch) : b)),
            },
          }),
      };
    }
    return null;
  }, [widgets, selectedId, selectedSection, selectedBlockId, styleSectionOf, updateWidget, pickedElement, reportStatus]);

  // The widget's actions menu (R-10). Expand opens a larger read-only view; Refine asks for a
  // proposal for this widget, and nothing changes until it is accepted (R-12).
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const widgetActions = useCallback(
    (widget: WidgetModel): WidgetActions => {
      const title = widget.title || messages.widget.untitled;
      return {
        onExpand: () => setExpandedId(widget.id),
        onResize: (size) => {
          updateWidgetById(
            widget.id,
            isElement(widget.content.type) ? { size, width: undefined } : { size, width: undefined, height: undefined }
          );
          announceOutline(messages.widget.actions.announceResized(title, messages.properties.sizes[size]));
        },
        visuals: visualsFor(widget),
        onChangeVisual: (kind) => {
          const content = switchVisual(widget, kind);
          if (!content) return;
          updateWidget(widget.id, { content });
          announceOutline(messages.widget.actions.announceVisual(title, messages.kinds[kind].label));
        },
        // J1 step 6: a proposal for this widget only, accepted or rejected in a dialog. With one
        // pending, Refine opens it instead of asking again.
        // With the API the proposal comes with the widget, and one dialog asks and reviews (LiveProposal).
        onRefine: () =>
          LIVE ? useLive.setState({ refiningId: widget.id }) : useProposalStore.getState().openRequest(widget.id),
        hasPendingProposal: LIVE
          ? "api" in widget.content && Boolean(widget.content.api.proposal)
          : pendingFor(proposals, widget.id) !== undefined,
        refineNot: (LIVE && reportStatus !== undefined && refineRefusal(widget)) || undefined,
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
    [updateWidgetById, updateWidget, setWidgetHidden, announceOutline, proposals, reportStatus]
  );

  // Said by a widget that has no data. Before a report is requested, the form only holds a sample.
  const query = useRequestStore((state) => (state.created ? state.fields.request : ""));

  // A text or a figure tells how high it is, and its box takes that height.
  const fitHeight = useCallback(
    (id: string, height: number) => updateWidget(id, { height: height === WIDGET_HEIGHT ? undefined : height }),
    [updateWidget]
  );
  // A report that is generating or finalised takes no typing.
  const takesText = useLive((state) => !LIVE || state.report?.status === "draft");

  // A double click shows the properties of what was pressed (owner request 2026-12-28).
  const openProperties = useCallback(
    (id: string, { at, part }: Pressed) => {
      select(id);
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      if (at !== null && widget && "api" in widget.content && widget.content.api.type === "combined") useElementFocus.getState().pick(id, at);
      useViewStore.getState().askProperty(part);
    },
    [select]
  );

  // Stable identity: the canvas memoises its nodes on this.
  const renderWidget = useCallback(
    (widget: WidgetModel, selected: boolean): ReactNode => {
      const definition = getWidgetDefinition(widget.content.type);
      const editing = editingId === widget.id;
      const index = widgets.findIndex((w) => w.id === widget.id);
      const stage = flow.stages[widget.id];
      const onOpenEvidence = allVerified(widget) && !definition.ownContent ? openEvidence : undefined;
      const move = {
        earlier: () => outlineMove(widget.id, "up"),
        later: () => outlineMove(widget.id, "down"),
        atStart: index <= 0,
        atEnd: index === widgets.length - 1,
      };
      const actions = widgetActions(widget);
      if (isElement(widget.content.type)) {
        const typeable =
          TYPEABLE_KINDS.has(widget.content.type) &&
          takesText &&
          (stage === undefined || stage === "done") &&
          // A text the API writes has no words to change before it is generated.
          !(widget.proposed && widget.content.type === "narrative");
        const ready = !widget.proposed && (stage === undefined || stage === "done");
        return (
          <ElementShell
            widget={widget}
            selected={selected}
            editing={editing}
            onStartText={typeable ? startText : undefined}
            onOpenProperties={openProperties}
            caption={elementCaption(widget)}
            runStage={stage}
            claimCount={flow.claimCount}
            onRetry={retryable(widget) ? flow.retry : undefined}
            failedReason={retryable(widget) ? undefined : messages.live.failedFinal}
            onReviewProposal={actions.hasPendingProposal ? actions.onRefine : undefined}
            onFit={fitHeight}
            menu={
              <ElementMenu
                widget={widget}
                actions={actions}
                ready={ready}
                move={move}
                onEditText={typeable ? () => startText(widget.id) : undefined}
                onOpenEvidence={ready && onOpenEvidence ? () => onOpenEvidence(widget.id) : undefined}
                onRemove={() => deleteWidget(widget.id)}
                onProperties={() => {
                  useViewStore.getState().select(widget.id);
                  useViewStore.getState().setPropertiesOpen(true);
                }}
              />
            }
          >
            <SeenChartsContext.Provider value={seenIds.includes(widget.id)}>
              <WidgetBody
                widget={widget}
                query={query}
                bare
                editing={editing}
                onChange={(patch) => editText(widget.id, patch)}
                onDone={() => doneEdit(widget.id)}
                selectedBlockId={selected ? selectedBlockId : null}
                onSelectBlock={selectBlock}
              />
            </SeenChartsContext.Provider>
          </ElementShell>
        );
      }
      return (
        <WidgetShell
          widget={widget}
          selected={selected}
          editing={editing}
          editLocked={editingId !== null}
          apiText={definition.apiText === true}
          typeableContent={TYPEABLE_KINDS.has(widget.content.type)}
          onStartEdit={startEdit}
          onOpenProperties={openProperties}
          onDoneEdit={doneEdit}
          onEditText={editText}
          onRemove={deleteWidget}
          runStage={stage}
          claimCount={flow.claimCount}
          onRetry={retryable(widget) ? flow.retry : undefined}
          failedReason={retryable(widget) ? undefined : messages.live.failedFinal}
          // An uploaded image has nothing to verify, so it has no evidence badge.
          onOpenEvidence={onOpenEvidence}
          actions={actions}
          verifiedCount={claimsSummary(widget, stage === "done")}
          selectedSection={selected ? selectedSection : null}
          onSelectSection={selectSection}
          move={move}
        >
          <SeenChartsContext.Provider value={seenIds.includes(widget.id)}>
            <WidgetBody
              widget={widget}
              query={query}
              editing={editing}
              onChange={(patch) => editText(widget.id, patch)}
              onDone={() => doneEdit(widget.id)}
              selectedBlockId={selected ? selectedBlockId : null}
              onSelectBlock={selectBlock}
            />
          </SeenChartsContext.Provider>
        </WidgetShell>
      );
    },
    [
      editingId,
      startEdit,
      startText,
      openProperties,
      doneEdit,
      editText,
      fitHeight,
      takesText,
      deleteWidget,
      flow.stages,
      flow.claimCount,
      flow.retry,
      openEvidence,
      widgetActions,
      widgets,
      outlineMove,
      selectedSection,
      selectSection,
      selectedBlockId,
      selectBlock,
      query,
      seenIds,
    ],
  );

  // The print copy has no controls.
  const renderPrintWidget = useCallback((widget: WidgetModel, selected: boolean): ReactNode => {
    const bare = isElement(widget.content.type);
    const body = <WidgetBody widget={widget} query={query} bare={bare} />;
    return bare ? (
      <ElementShell widget={widget} selected={selected} caption={elementCaption(widget)}>
        {body}
      </ElementShell>
    ) : (
      <WidgetShell widget={widget} selected={selected}>
        {body}
      </WidgetShell>
    );
  }, [query]);

  const clearNote =
    undoNote && undoNote.widgets === widgets && removed
      ? undoNote.cleared
        ? messages.clearCanvas.cleared(messages.layout.widgets(removed.length))
        : removed.length > 1
          ? messages.outline.removedManyNotice(messages.layout.widgets(removed.length))
          : messages.outline.removedNotice(removed[0].widget.title || messages.widget.untitled)
      : null;
  // Widgets taken out in Dev mode are offered back the same way.
  const widgetsRemoved = useCallback(
    (ids: string[]) => {
      afterDelete(ids);
      setUndoNote({ cleared: false, widgets: useDraftStore.getState().widgets });
    },
    [afterDelete]
  );
  const undoClear = useCallback(() => {
    const cleared = undoNote?.cleared;
    undoDelete();
    setUndoNote(null);
    // The Undo button disappears, so focus goes to the control that started the clear, or the canvas.
    window.setTimeout(() => {
      document.querySelector<HTMLElement>(cleared ? "[data-clear-canvas]" : "#canvas-main")?.focus();
    }, 0);
  }, [undoDelete, undoNote]);

  return {
    clearCanvas,
    clearNote,
    undoClear,
    widgetsRemoved,
    dismissClearNote: () => setUndoNote(null),
    flow,
    panes,
    widgets,
    selectedId,
    selectedWidget,
    widgetActions,
    addElements: ADD_ELEMENTS,
    addSaved,
    renderWidget,
    renderPrintWidget,
    resizeWidget,
    resizeLimits: limitsOf,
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
    selectedSection,
    selectSection,
    moveSection: moveSectionOf,
    startEdit,
    formatTarget,
    // The header and footer of the pages, edited like a text (owner request 2026-12-29).
    edges: {
      resolved: edges,
      changed: Object.keys(chosenEdges).length > 0,
      target: edgeTarget,
      typingPage: edgeFocus?.page ?? null,
      setText: setEdgeText,
      reset: resetEdges,
    },
    setSectionRemoved: setSectionRemovedOf,
    styleSection: styleSectionOf,
    outlineAnnouncement: outlineNote.tick % 2 === 0 ? outlineNote.text : `${outlineNote.text}\u200b`,
    revealRequest,
    seenIds,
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
    reportExport,
    addWidget: addWidgetStaggered,
    addLocked,
    addConfigured,
    updateSelected,
    expandedWidget: widgets.find((w) => w.id === expandedId) ?? null,
    closeExpanded: () => setExpandedId(null),
    renderExpandedBody: (widget: WidgetModel): ReactNode => <WidgetBody widget={widget} query={query} />,
    pageContext,
    clearPageSelection: () => select(null),
  };
}
