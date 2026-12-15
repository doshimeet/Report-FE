// The one hook for the editor screen (R-27). Components stay presentational: data comes in
// through props and intents go out through callbacks. This hook is the only thing that reads the
// stores.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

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
  applyDrop,
  applyResizeChanges,
  pageContentHeight,
  pageStride,
  rowsForOrientation,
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
  widgetHueFor,
  widgetHeight,
  widgetWidth,
  createWidgetId,
  ADD_ORIGIN,
  lowestFreeY,
  type Point,
  type WidgetContent,
  type WidgetKind,
  type WidgetModel,
  type WidgetPatch,
  type WidgetSize,
} from "@/atlas/domain/widget";
import { EmptySlot } from "./EmptySlot";
import { usePanes } from "./use-panes";
import { useReportExport } from "./export/use-report-export";
import { PageSheet } from "./PageSheet";
import { WidgetShell, type WidgetActions } from "@/atlas/features/widget-shell/WidgetShell";
import {
  LIVE,
  addConfiguredWidget,
  allVerified,
  claimsSummary,
  isApiType,
  moveToSection,
  openBlankReport,
  retryable,
  useLive,
  type WidgetInsertTarget,
} from "@/atlas/live/backend";
import { LIVE_PALETTE, liveWidgetInput } from "@/atlas/live/palette";
import { applyPageBreaks, groupedIds, isGroup, isStudioKind, sizeSections, studioOf } from "@/atlas/domain/studio-widget";
import { useLiveFlow } from "@/atlas/live/use-live-flow";
import { createTemplateWidgets } from "@/atlas/registries/page-template-registry";
import {
  getWidgetDefinition,
  widgetRegistry,
} from "@/atlas/registries/widget-registry";
import { VISUAL_KINDS, isVisualKind, switchVisualContent } from "@/atlas/domain/visual";
import {
  moveSection,
  resolvedSectionStyle,
  setSectionRemoved,
  setSectionStyle,
  visibleSections,
  type SectionId,
  type SectionStyle,
} from "@/atlas/domain/widget-sections";
import { withStyle } from "@/atlas/domain/rich-text";
import type { FormatTarget } from "./SectionFormatBar";
import { messages } from "@/atlas/platform/messages";
import { pendingFor, useProposalStore } from "@/atlas/state/proposal-store";
import { useDraftStore } from "@/atlas/state/draft-store";
import { useEvidenceStore } from "@/atlas/state/evidence-store";
import { useViewStore } from "@/atlas/state/view-store";

function visualsFor(widget: WidgetModel): { kind: WidgetKind; label: string }[] {
  if (!isVisualKind(widget.content.kind) || isApiType(widget.content.kind)) return [];
  const own = widget.content.kind;
  return [own, ...VISUAL_KINDS.filter((k) => k !== own)].map((kind) => ({
    kind,
    label: messages.kinds[kind].label,
  }));
}

function switchVisual(widget: WidgetModel, kind: WidgetKind): WidgetContent | null {
  return switchVisualContent(widget.content, kind);
}

// Widgets whose content is the person's own text, typed on the card in edit mode.
const TYPEABLE_KINDS: ReadonlySet<WidgetKind> = new Set<WidgetKind>(["text", "richtext"]);

function pageInsertTarget(frame: PageFrame): WidgetInsertTarget {
  return { kind: "page", afterId: frame.widgetIds.at(-1), blank: frame.index > 0 && frame.widgetIds.length === 0 };
}

export function useEditorScreen() {
  const openEvidence = useEvidenceStore((state) => state.open);
  const widgets = useDraftStore((state) => state.widgets);
  const proposals = useProposalStore((state) => state.proposals);
  const addWidget = useDraftStore((state) => state.addWidget);
  const updateWidget = useDraftStore((state) => state.updateWidget);
  const moveWidget = useDraftStore((state) => state.moveWidget);
  const reorderWidget = useDraftStore((state) => state.reorderWidget);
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
  const displayWidgets = useMemo(() => {
    const grouped = groupedIds(widgets);
    return applyPageBreaks(sizeSections(widgets, pageContentHeight(orientation)).filter((widget) => !grouped.has(widget.id)), true);
  }, [widgets, orientation]);
  const layout = useMemo(
    () => computeLayout(displayWidgets, layoutMode, { preset, placeholders: true, minPages, orientation }),
    [displayWidgets, layoutMode, preset, minPages, orientation]
  );
  // The PDF is always the multi-page layout, whatever the editing mode is, and it holds the VISIBLE
  // widgets only: a hidden widget is excluded from outputs (R-11).
  // `outputWidgets` also carries a hidden widget's "start on a new page" onto the next visible one.
  const printWidgets = useMemo(() => applyPageBreaks(outputWidgets(displayWidgets)), [displayWidgets]);
  // The preset sets the rows per page, so the printed pages match the screen. No placeholders.
  const printLayout = useMemo(
    () => computeLayout(printWidgets, "multi", { preset, orientation }),
    [printWidgets, preset, orientation]
  );
  const hiddenCount = widgets.filter((widget) => widget.hidden).length;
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
            displayWidgets,
            resizeChanges(displayWidgets, layout, resizePreview.id, resizePreview.width, resizePreview.height)
          )
        : displayWidgets,
    [displayWidgets, layout, resizePreview]
  );
  const canvasLayout = useMemo(
    () =>
      previewWidgets === displayWidgets
        ? layout
        : computeLayout(previewWidgets, layoutMode, { preset, placeholders: true, minPages, orientation }),
    [previewWidgets, displayWidgets, layout, layoutMode, preset, minPages, orientation]
  );
  // The dragged widget keeps its stored size here: the canvas draws it at the pointer size itself,
  // and its handle compares the final size with the stored one to decide whether to commit.
  const canvasWidgets = useMemo(
    () =>
      resizePreview && previewWidgets !== displayWidgets
        ? previewWidgets.map((widget) =>
            widget.id === resizePreview.id
              ? (displayWidgets.find((original) => original.id === widget.id) ?? widget)
              : widget
          )
        : displayWidgets,
    [previewWidgets, displayWidgets, resizePreview]
  );

  const outline = useMemo(() => buildOutline(widgets, layout), [widgets, layout]);

  // The page selected as a whole, only while it exists (the pages change as widgets move) and a
  // report mode is on. A stale selection is treated as none.
  const selectedPage =
    layoutMode !== "freeform" && storedPage !== null && storedPage < layout.pages.length
      ? storedPage
      : null;

  const selectedWidget = widgets.find((w) => w.id === selectedId) ?? null;
  const liveStatus = useLive((state) => state.report?.status);
  const liveEditable = liveStatus === undefined || liveStatus === "draft" || liveStatus === "outline";
  const addSection = selectedId && widgets.find((widget) => !widget.hidden && studioOf(widget)?.kind === "container" &&
    (widget.id === selectedId || studioOf(widget)?.targets?.includes(selectedId)));
  const addPageFrame = selectedPage !== null ? layout.pages[selectedPage]
    : layout.pages.find((page) => page.widgetIds.includes(selectedId ?? ""));
  const addSectionId = addSection ? addSection.id : undefined;
  const addTarget = useMemo<WidgetInsertTarget | undefined>(() =>
    addSectionId ? { kind: "section", id: addSectionId }
      : addPageFrame ? pageInsertTarget(addPageFrame) : undefined, [addSectionId, addPageFrame]);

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
  const [widgetSetup, setWidgetSetup] = useState<{ kind: WidgetKind; target?: WidgetInsertTarget } | null>(null);
  const selectLiveWidget = useCallback(async (kind: WidgetKind, target?: WidgetInsertTarget) => {
    if (!useLive.getState().report && !(await openBlankReport())) return;
    const status = useLive.getState().report?.status;
    if (status !== "outline" && status !== "draft") {
      useLive.setState({ notice: messages.live.addNeedsReport });
      return;
    }
    if (kind === "narrative" || kind === "richtext" || isStudioKind(kind)) {
      await addConfiguredWidget({ ...liveWidgetInput(kind), title: messages.kinds[kind].defaultTitle }, target);
      return;
    }
    setWidgetSetup({ kind, target });
  }, []);

  const addAt = useCallback(
    (
      kind: WidgetKind,
      position: Point,
      onPage?: { size: WidgetSize; placement: Point }
    ): WidgetModel | null => {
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
      if (LIVE) {
        void selectLiveWidget(kind, addTarget);
        return;
      }
      if (selectedPage === null || layoutMode === "freeform") {
        addAt(kind, { x: ADD_ORIGIN.x, y: lowestFreeY(widgets) });
        return;
      }
      addToPage(kind, selectedPage);
    },
    [addAt, addToPage, widgets, selectedPage, layoutMode, selectLiveWidget, addTarget]
  );

  const sectionAt = useCallback((point: Point, excludedId?: string) => displayWidgets.find((widget) => {
    const at = layout.positions[widget.id];
    return widget.id !== excludedId && at && !widget.hidden && studioOf(widget)?.kind === "container" &&
      point.x >= at.x && point.x <= at.x + widgetWidth(widget) && point.y >= at.y && point.y <= at.y + widgetHeight(widget);
  })?.id, [displayWidgets, layout.positions]);

  const sectionDrop = useCallback((id: string, point: Point): boolean => {
    if (!LIVE || layoutMode === "freeform") return false;
    const widget = useDraftStore.getState().widgets.find((entry) => entry.id === id);
    if (!widget || isGroup(studioOf(widget)) || studioOf(widget)?.kind === "page-break") return true;
    const destination = sectionAt(point, id);
    if (!destination) return false;
    void moveToSection(id, destination);
    return true;
  }, [layoutMode, sectionAt]);

  // Dropped from the palette. Freeform: where it was dropped. A report mode: onto the page under the
  // pointer when there is one (in its first free room), else the selected page, else the end.
  const dropWidget = useCallback(
    (kind: WidgetKind, position: Point) => {
      if (layoutMode === "freeform") {
        const section = LIVE ? sectionAt(position) : undefined;
        if (LIVE) void selectLiveWidget(kind, section ? { kind: "section", id: section } : undefined);
        else addAt(kind, position);
        return;
      }
      const page = layout.pages.find(
        (frame) =>
          position.x >= frame.origin.x &&
          position.x <= frame.origin.x + frame.size.width &&
          position.y >= frame.origin.y &&
          position.y <= frame.origin.y + frame.size.height
      );
      if (LIVE) {
        const section = sectionAt(position);
        void selectLiveWidget(kind, section ? { kind: "section", id: section }
          : page ? pageInsertTarget(page) : addTarget);
      }
      else if (page) addToPage(kind, page.index);
      else addWidgetStaggered(kind);
    },
    [layoutMode, layout.pages, addAt, addToPage, addWidgetStaggered, selectLiveWidget, addTarget, sectionAt]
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
      // A template taller than the page (three rows on a horizontal page) is appended instead.
      if (frame && frame.widgetIds.length === 0 && template.rows.length <= rowsForOrientation(orientation)) {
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
  // Download as PDF, Word or PowerPoint, from the same document structure as the printed PDF.
  const reportExport = useReportExport({
    widgets: printWidgets,
    allWidgets: widgets,
    layout: printLayout,
    orientation,
    versionNumber: flow.finalise.version?.number ?? null,
    downloadPdf,
  });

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
      const parent = widgets.find((widget) => studioOf(widget)?.kind === "container" && studioOf(widget)?.targets?.includes(id));
      if (LIVE && parent) {
        const targets = studioOf(parent)?.targets ?? [];
        const index = targets.indexOf(id);
        const next = index + (direction === "up" ? -1 : 1);
        if (next >= 0 && next < targets.length) void moveToSection(id, parent.id, targets[direction === "up" ? next : next + 1]);
        return;
      }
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
      const current = layoutMode === "freeform" ? useDraftStore.getState().widgets : displayWidgets;
      if (!current.some((widget) => widget.id === id)) {
        updateWidget(id, { ...extra, width, height });
        return { count: 0, pushed: false };
      }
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
    [displayWidgets, layout, layoutMode, updateWidget, moveWidget]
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

  // Edit mode (owner request 2026-12-11, Canva-style): the pencil, or a double click on a section,
  // makes the widget's text typeable in place, with the format bar over the canvas. No form and no
  // Save: each field applies as it loses focus. The pressed pencil, Escape, or selecting something
  // else leaves edit mode.
  const startEdit = useCallback(
    (id: string) => {
      select(id);
      setEditingId(id);
      const view = useViewStore.getState();
      if (view.selectedSection === null) selectSection("title");
      const widget = useDraftStore.getState().widgets.find((w) => w.id === id);
      announceOutline(messages.widget.announceEditing(widget?.title || messages.widget.untitled));
    },
    [select, setEditingId, selectSection, announceOutline]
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
    if (!widget || TYPEABLE_KINDS.has(widget.content.kind)) return;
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
      // Caret at the end, as a click after the text would put it.
      const range = document.createRange();
      range.selectNodeContents(field);
      range.collapse(false);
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

  const placeWidget = useCallback(
    (id: string, plan: DropPlan | null) => {
      const draft = useDraftStore.getState();
      const widget = draft.widgets.find((w) => w.id === id);
      if (!widget) return;
      const title = widget.title || messages.widget.untitled;
      if (!plan) {
        announceOutline(messages.canvas.announceDropBlocked(title));
        return;
      }
      const next = applyDrop(draft.widgets, layout, id, plan);
      if (next === draft.widgets) return;
      // Keep a page in place when its last widget moves to another page.
      draft.setPages(next, Math.max(draft.minPages, layout.pageCount));
      announceOutline(messages.canvas.announceMoved(title));
    },
    [layout, announceOutline]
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
  // widget. A title, description or source, a Text widget's text, or a Rich text section. Null for
  // anything else (a chart's or a table's content, or nothing picked): then there is no bar.
  const selectedBlockId = useViewStore((state) => state.selectedBlockId);
  const selectBlock = useViewStore((state) => state.selectBlock);
  const formatTarget = useMemo((): FormatTarget | null => {
    const widget = widgets.find((w) => w.id === selectedId);
    if (!widget || selectedSection === null) return null;
    if (!visibleSections(widget.sections).includes(selectedSection)) return null;
    if (selectedSection !== "content" || widget.content.kind === "text") {
      return {
        label:
          selectedSection === "content"
            ? messages.sections.bodyLabel
            : messages.sections.names[selectedSection],
        style: resolvedSectionStyle(widget.sections, selectedSection),
        apply: (patch) => styleSectionOf(widget.id, selectedSection, patch),
      };
    }
    if (widget.content.kind === "richtext") {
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
              kind: "richtext",
              blocks: blocks.map((b) => (b.id === block.id ? withStyle(b, patch) : b)),
            },
          }),
      };
    }
    return null;
  }, [widgets, selectedId, selectedSection, selectedBlockId, styleSectionOf, updateWidget]);

  // The widget's actions menu (R-10). Expand opens a larger read-only view; Refine asks for a
  // proposal for this widget, and nothing changes until it is accepted (R-12).
  const [expandedId, setExpandedId] = useState<string | null>(null);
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
        // J1 step 6: a proposal for this widget only, accepted or rejected in a dialog. With one
        // pending, Refine opens it instead of asking again.
        onRefine: studioOf(widget) ? undefined : () => useProposalStore.getState().openRequest(widget.id),
        hasPendingProposal: pendingFor(proposals, widget.id) !== undefined,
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
    [updateWidgetById, updateWidget, setWidgetHidden, announceOutline, proposals]
  );

  // Stable identity: the canvas memoises its nodes on this.
  const renderWidget = useCallback(
    (widget: WidgetModel, selected: boolean): ReactNode => {
      const definition = getWidgetDefinition(widget.content.kind);
      const { Body } = definition;
      const editing = editingId === widget.id;
      const index = widgets.findIndex((w) => w.id === widget.id);
      return (
        <WidgetShell
          tone={cardToneFor(widget.content.kind)}
          hue={widgetHueFor(widget.content.kind)}
          icon={definition.icon}
          widget={widget}
          selected={selected}
          editing={editing}
          editLocked={editingId !== null}
          apiText={definition.apiText === true}
          typeableContent={TYPEABLE_KINDS.has(widget.content.kind)}
          onStartEdit={startEdit}
          onDoneEdit={doneEdit}
          onEditText={editText}
          onRemove={deleteWidget}
          runStage={flow.stages[widget.id]}
          claimCount={flow.claimCount}
          onRetry={retryable(widget) ? flow.retry : undefined}
          failedReason={retryable(widget) ? undefined : messages.live.failedFinal}
          onOpenEvidence={allVerified(widget) ? openEvidence : undefined}
          actions={widgetActions(widget)}
          verifiedCount={claimsSummary(widget, flow.stages[widget.id] === "done")}
          selectedSection={selected ? selectedSection : null}
          onSelectSection={selectSection}
          move={{
            earlier: () => outlineMove(widget.id, "up"),
            later: () => outlineMove(widget.id, "down"),
            atStart: index <= 0,
            atEnd: index === widgets.length - 1,
          }}
        >
          <Body
            widget={widget}
            editing={editing}
            onChange={(patch) => editText(widget.id, patch)}
            onDone={() => doneEdit(widget.id)}
            selectedBlockId={selected ? selectedBlockId : null}
            onSelectBlock={selectBlock}
          />
        </WidgetShell>
      );
    },
    [
      editingId,
      startEdit,
      doneEdit,
      editText,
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
    paletteItems: LIVE ? LIVE_PALETTE.map(getWidgetDefinition) : widgetRegistry.filter((entry) => !isApiType(entry.kind) && !isStudioKind(entry.kind)),
    widgetSetup,
    closeWidgetSetup: () => setWidgetSetup(null),
    renderWidget,
    renderPrintWidget,
    resizeWidget,
    resizePreview: setResizePreview,
    canvasWidgets,
    canvasLayout,
    placeWidget,
    sectionAt,
    sectionDrop,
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
    setSectionRemoved: setSectionRemovedOf,
    styleSection: styleSectionOf,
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
    reportExport,
    addWidget: addWidgetStaggered,
    updateSelected,
    expandedWidget: widgets.find((w) => w.id === expandedId) ?? null,
    closeExpanded: () => setExpandedId(null),
    renderExpandedBody: (widget: WidgetModel): ReactNode => {
      const { Body } = getWidgetDefinition(widget.content.kind);
      return <Body widget={widget} />;
    },
    pageContext,
    liveWidgets: LIVE,
    canAddToPage: LIVE ? liveEditable : pageContext?.room != null,
    canAddToSection: LIVE && liveEditable && !!addSection && addSection.id === selectedId,
    addSectionTitle: LIVE && addSection ? addSection.title || "Section" : null,
    clearPageSelection: () => select(null),
  };
}
