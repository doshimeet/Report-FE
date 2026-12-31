import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Sparkles, X } from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";

import { sectionOf, sectionsAreOlder } from "@/development-dataworkbench/domain/report-sections";
import { SectionsSheet } from "@/development-dataworkbench/features/sections/SectionsSheet";
import { CanvasProvider } from "@/development-dataworkbench/canvas/reactflow/CanvasControls";
import { ReactFlowCanvas } from "@/development-dataworkbench/canvas/reactflow/ReactFlowCanvas";
import { EvidencePanel } from "@/development-dataworkbench/features/evidence/EvidencePanel";
import { usePickedElement } from "@/development-dataworkbench/live/ElementProperties";
import { LiveNotice } from "@/development-dataworkbench/live/LiveWidget";
import { GenerationOverlay } from "@/development-dataworkbench/live/GenerationOverlay";
import { addIndicator, editReport, organize, useLive } from "@/development-dataworkbench/live/backend";
import { LiveProposal } from "@/development-dataworkbench/live/LiveProposal";
import { LIVE } from "@/development-dataworkbench/live/mode";
import { SuggestedWidgets } from "@/development-dataworkbench/live/SuggestedWidgets";
import { formatUsd, widgetCostUsd } from "@/development-dataworkbench/domain/cost";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { lendCanvas } from "@/development-dataworkbench/state/search-store";
import { widgetWords } from "@/development-dataworkbench/live/widget-words";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

import { SectionFormatBar } from "./SectionFormatBar";
import { CanvasDock } from "./CanvasDock";
import type { SidebarView } from "@/development-dataworkbench/features/chat/WorkspaceSidebar";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";
import { lastRevision } from "@/development-dataworkbench/state/finalise-store";
import { EditorHeader } from "./EditorHeader";
import { PDF_HINT_ID } from "./EditorHeader";
import { ReportFacts } from "./ReportFacts";
import { UndoNote } from "./UndoNote";
import { WorkspaceLayout } from "./WorkspaceLayout";
import { GenerateDrawer } from "./GenerateDrawer";
import { GeneratePanel } from "./GeneratePanel";
import { InfoPopover } from "./InfoPopover";
import { NewReportSheet } from "./NewReportSheet";
import { OutlinePanel } from "./OutlinePanel";
import { OutlineReview } from "./OutlineReview";
import { ProposalDialogs } from "./ProposalDialogs";
import { AddTarget, PagePanel } from "./PageContext";
import { PageLayoutPanel } from "./PageLayoutPanel";
import { ReportWidgetTemplates } from "./ReportWidgetTemplates";
import { TemplateGallery } from "./TemplateGallery";
import { PrintReport } from "./PrintReport";
import { PreviewReport } from "./PreviewReport";
import { PropertiesPanel } from "./PropertiesPanel";
import type { SelectionContext } from "./PropertiesSidebar";
import { WidgetExpandDialog } from "./WidgetExpandDialog";
import { useEditorScreen } from "./use-editor-screen";
import { JsonPanel } from "./JsonPanel";
import { AppSettingsSheet } from "./AppSettingsSheet";
import { PageAddress } from "./PageAddress";
import { PageEdgeFields } from "./PageEdgeFields";
import { pickEdge } from "@/development-dataworkbench/state/page-edges-store";
import { useAppSettings } from "./use-app-settings";
import type { AppSettings } from "@/development-dataworkbench/domain/app-settings";
import { isKept, usePlaces } from "./use-places";
import { useUiTree } from "./use-ui-tree";
import { useEnteringOnce } from "@/development-dataworkbench/features/shell/use-reveal";
import { WidgetPalette } from "./WidgetPalette";
import { SavedWidgets } from "@/development-dataworkbench/features/widget-builder/SavedWidgets";
import { useSavedWidgets } from "@/development-dataworkbench/state/saved-widgets-store";

// The editor, laid out as: a 56px header (back, home, the request as the document title, the layout
// mode pill, PDF, account), a 38px sub-bar (chat toggle, live page and widget count, panel toggle),
// then the workspace: the chat on the left (20% of the window, can slide away or take the whole
// workspace in its full view), the dot-grid canvas with its floating dock at the bottom centre, and
// the report panel on the right (Outline, Add and Properties tabs; selecting a widget opens
// Properties). PROPOSED sizes (R-35): header 56px, sub-bar 38px, chat 20% (at least 17rem), panel 20rem.
export function EditorScreen() {
  const screen = useEditorScreen();
  const savedWidgets = useSavedWidgets((state) => state.saved);
  // Dev mode: the selected widget, or else the selected page, as live JSON that can be edited.
  const reportId = useRequestStore((state) => state.reportId);
  const { versions, version: currentVersion, exportReady } = screen.flow.finalise;
  const places = usePlaces(screen.widgets, screen.layout);
  const appSettings = useAppSettings(places.pages);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // A theme being tried in the settings shows on the pages at once; it is kept only when saved (owner request 2026-12-24).
  const [triedLook, setTriedLook] = useState<AppSettings["theme"]>(null);
  const look = (settingsOpen ? triedLook : null) ?? appSettings.chosen.theme ?? null;
  const uiTree = useUiTree(
    screen.widgets,
    screen.layout,
    places,
    appSettings.settled,
    exportReady
      ? { number: currentVersion?.revision ?? 1, status: "final" }
      : { number: lastRevision(versions, reportId) + 1, status: "draft" },
    screen.selectedWidget
      ? { type: "widget", instanceId: screen.selectedWidget.instanceId ?? screen.selectedWidget.id }
      : screen.selectedPage !== null
        ? { type: "page", pageId: places.pages[screen.selectedPage]?.id ?? "" }
        : null,
    {
      // With the API on, a finalised report takes no more edits.
      locked: screen.addLocked ? "busy" : LIVE && exportReady ? "final" : null,
      onRemoved: screen.widgetsRemoved,
    },
  );
  // The entrance motion plays once, when the workspace opens (design refresh 2026-12-11).
  const entering = useEnteringOnce();
  const { flow, panes } = screen;
  // The guided report is a flow of its own (/guided, owner request 2026-12-10); the request sheet
  // is the form.
  const router = useRouter();
  const building = useLive((state) => state.building !== null);
  // From the chat page the canvas opens with the same conversation beside it (?chat=open).
  const [chosenView, setSidebarView] = useState<SidebarView | null>(null);
  const sidebarView = chosenView ?? (router.query.chat === "open" ? "chat" : "elements");
  // Every way from here to the guided report carries the report on the canvas (owner request 2026-12-22).
  const openGuided = () => {
    if (LIVE && editReport()) void router.push({ pathname: ROUTES.guided, query: { step: "report" } });
    else void router.push(ROUTES.guided);
  };
  // A report from the guided flow: the sidebar does not offer the guided approach (owner request 2026-12-11).
  const fromGuided = useRequestStore((state) => state.fromGuided);
  const sidebarCollapsed = useViewStore((state) => state.depthMenuCollapsed);
  const toggleSidebar = useViewStore((state) => state.toggleDepthMenu);
  // The right panel shows for a selected widget or page once its tab is pressed; Close leaves the selection
  // (owner request 2026-12-23).
  const selectedId = screen.selectedWidget?.id ?? null;
  const selectedPage = screen.selectedPage;
  const hasSelection = selectedId !== null || selectedPage !== null;
  const setPropertiesOpen = useViewStore((state) => state.setPropertiesOpen);
  // With nothing selected the panel holds the whole product, in Dev mode only (owner request 2026-12-24).
  const panelOpen = useViewStore((state) => state.propertiesOpen) && (hasSelection || (uiTree.open && screen.widgets.length > 0));
  // An element picked inside a widget is let go when another widget is selected, also while the properties are closed.
  usePickedElement(screen.selectedWidget);
  const openWidgets = () => {
    setSidebarView("elements");
    if (sidebarCollapsed) toggleSidebar();
  };
  const hasWidgets = screen.widgets.length > 0;
  const { run } = flow.generate;
  // Focus mode (owner request 2026-12-11): the left sidebar collapses to its icon rail and the
  // properties close. Pressed again, the left sidebar comes back.
  const anySidebarOpen = !sidebarCollapsed || panelOpen;
  const toggleFocus = () => {
    if (anySidebarOpen) {
      if (!sidebarCollapsed) toggleSidebar();
      if (panelOpen) setPropertiesOpen(false);
    } else {
      toggleSidebar();
    }
  };
  // Opening the properties narrows the canvas from the right. If that covers the selected widget, the
  // canvas brings it back into view; otherwise nothing moves.
  const requestReveal = useViewStore((state) => state.requestReveal);
  useEffect(() => {
    if (selectedId === null || !panelOpen) return;
    const frame = requestAnimationFrame(() => {
      const canvas = document.getElementById("canvas-main")?.getBoundingClientRect();
      const node = document.querySelector(`.react-flow__node[data-id="${CSS.escape(selectedId)}"]`)?.getBoundingClientRect();
      if (canvas && node && node.right > canvas.right && node.left > canvas.left) requestReveal(selectedId);
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId, panelOpen, requestReveal]);
  const generateBlocked = flow.generate.running || flow.finalise.killed;
  // The Generate drawer above the dock. The first press of Generate starts a run and opens it; after
  // that the button opens and closes it.
  const [drawerOpen, setDrawerOpen] = useState(false);
  // The report as it is downloaded, over the workspace. The workspace stays as it is behind it.
  const [previewing, setPreviewing] = useState(false);
  const closePreview = useCallback(() => {
    setPreviewing(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-open-preview]")?.focus());
  }, []);
  // What the search finds in this report and can do on the canvas (owner request 2026-12-30). Lent again after each
  // drawing, so the search never acts on an older report.
  useEffect(() => {
    lendCanvas(() => {
      const pageOf = new Map(screen.outline.flatMap((group) => group.items.map((item) => [item.id, group.pageNumber] as const)));
      const firstOn = (index: number) => screen.layout.pages[index]?.widgetIds[0];
      return {
        pages: hasWidgets ? screen.outline.flatMap(({ pageNumber }) => (pageNumber === null ? [] : [{ number: pageNumber }])) : [],
        widgets: screen.widgets.map((widget) => ({
          id: widget.id,
          title: widget.title || messages.widget.untitled,
          text: widgetWords(widget),
          page: pageOf.get(widget.id) ?? null,
          hidden: widget.hidden,
          kind: messages.kinds[widget.content.type].label,
          Icon: screen.iconFor(widget.content.type),
        })),
        showPage: (index) => {
          setPreviewing(false);
          useViewStore.getState().selectPage(index);
          const first = firstOn(index);
          if (first) requestReveal(first);
        },
        showWidget: (id) => {
          setPreviewing(false);
          screen.outlineSelect(id);
        },
        preview: hasWidgets ? () => setPreviewing(true) : null,
        settings: hasWidgets ? () => setSettingsOpen(true) : null,
        download: (format) => void screen.reportExport.download(format),
        downloadLocked: flow.finalise.exportReady ? null : messages.search.finaliseFirst,
        addIndicator:
          LIVE && reportStatus === "draft" && !screen.addLocked
            ? async (indicator) => {
                const had = new Set(useDraftStore.getState().widgets.map(({ id }) => id));
                if (!(await addIndicator(indicator))) return false;
                const added = useDraftStore.getState().widgets.find(({ id }) => !had.has(id));
                if (added) screen.outlineSelect(added.id);
                return true;
              }
            : null,
      };
    });
  });
  useEffect(() => () => lendCanvas(null), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const { version, stale } = flow.finalise;
  const genStatus = flow.generate.running
    ? "running"
    : run.failed > 0 && run.finished
      ? "failed"
      : version !== null && stale
        ? "stale"
        : run.total > 0
          ? "ready"
          : "idle";
  // J1 step 4: a run starts only after the outline and its cost are reviewed and confirmed. The
  // page panel closes meanwhile, so the outline is drawn once (in the review).
  const [reviewOpen, setReviewOpen] = useState(false);
  // The start modal shows on arrival at an empty canvas, until closed or a way in is chosen.
  // Not when a report is on its way from the guided flow or the chat.
  const [startOpen, setStartOpen] = useState(() => {
    const { pendingPages, autoLoad } = useRequestStore.getState();
    return pendingPages === null && !autoLoad && screen.widgets.length === 0;
  });
  // The structure of the report, changed once it is a draft (owner request 2026-12-22).
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const reportStatus = useLive((state) => state.report?.status);
  const economyCount = useLive((state) => state.report?.intake.economies.length ?? 0);
  const sections = LIVE
    ? {
        onOpen: () => setSectionsOpen(true),
        locked: screen.widgets.every((widget) => sectionOf(widget) || widget.hidden)
          ? messages.reportSections.dockEmpty
          : reportStatus !== "draft" || screen.addLocked
            ? messages.reportSections.dockDraft
            : null,
        older: sectionsAreOlder(screen.widgets),
      }
    : undefined;
  const openReview = () => {
    screen.clearPageSelection();
    setReviewOpen(true);
  };
  const reviewWidgets = screen.widgets.filter((w) => !w.hidden);
  const reviewPages = Math.max(
    1,
    screen.outline.filter((group) => group.items.some((item) => !item.hidden))
      .length,
  );
  const reviewCost = formatUsd(
    reviewWidgets.reduce((sum, w) => sum + widgetCostUsd(w.content.type), 0),
  );
  const confirmReview = () => {
    setReviewOpen(false);
    flow.startRun();
    setDrawerOpen(true);
  };
  const onDockGenerate = () => {
    if (run.total === 0 && !flow.finalise.killed) {
      openReview();
    } else {
      setDrawerOpen((open) => !open);
    }
  };
  const outlinePanel = (
    <OutlinePanel
      groups={screen.outline}
      selectedId={screen.selectedId}
      // Announced by the screen-wide region below, which is mounted whatever the panel shows.
      announcement=""
      iconFor={screen.iconFor}
      onSelect={screen.outlineSelect}
      onMove={screen.outlineMove}
      onToggleHidden={screen.outlineToggleHidden}
      onDelete={screen.deleteWidget}
      removedNotice={screen.removedNotice}
      onDeletePage={screen.deletePage}
      selectedPage={screen.selectedPage}
      onSelectPage={screen.togglePage}
      onMovePage={screen.movePage}
      onAddPage={screen.addBlankPage}
      onUndo={screen.undoDelete}
    />
  );

  // Properties of the selection, on the right of the canvas (reviewer feedback 2026-12-12). A widget
  // shows its properties; a page its pages, widgets, orientation and outline.
  const addressed = places.pages.map(({ id }, index) => ({ id, number: index + 1, path: places.paths[id] }));
  const addressedPage = selectedPage === null ? undefined : addressed[selectedPage];
  const devMode = {
    on: uiTree.open,
    onToggle: () => uiTree.setOpen(!uiTree.open),
    content: <JsonPanel state={uiTree} />,
  };
  const selectionContext: SelectionContext | null = !hasSelection
    ? hasWidgets
      ? {
          title: messages.uiTree.levels.product,
          key: "product",
          onClose: () => setPropertiesOpen(false),
          devMode,
          content: null,
          productOnly: true,
        }
      : null
    : {
        title: uiTree.open && uiTree.level === "product"
          ? messages.uiTree.levels.product
          : screen.selectedWidget
          ? screen.selectedWidget.title || messages.widget.untitled
          : messages.uiTree.page((selectedPage ?? 0) + 1),
        key: `${selectedId ?? ""}|${selectedPage ?? ""}`,
        onClose: () => setPropertiesOpen(false),
        devMode,
        content:
          screen.pageContext && !screen.selectedWidget ? (
            <PagePanel
              page={screen.pageContext}
              facts={
                <ReportFacts
                  mode={screen.layoutMode}
                  status={
                    screen.status ||
                    messages.layout.widgets(screen.widgets.length)
                  }
                  orientation={screen.orientation}
                  onOrientationChange={screen.changeOrientation}
                />
              }
              address={
                screen.layoutMode === "multi" && addressedPage ? (
                  <PageAddress
                    key={addressedPage.id}
                    path={isKept(addressedPage.id) ? addressedPage.path : null}
                    others={addressed.filter((page) => page !== addressedPage)}
                    locked={screen.addLocked || (LIVE && exportReady)}
                    onChange={(path) => places.setPath(addressedPage.id, path)}
                  />
                ) : undefined
              }
              edges={
                screen.layoutMode === "freeform" ? undefined : (
                  <PageEdgeFields
                    edges={screen.edges.resolved}
                    changed={screen.edges.changed}
                    onPick={(slot) => pickEdge(slot, null)}
                    onText={screen.edges.setText}
                    onReset={screen.edges.reset}
                  />
                )
              }
              outline={outlinePanel}
              onAddHere={openWidgets}
              onDelete={() => {
                const page =
                  selectedPage === null
                    ? undefined
                    : screen.layout.pages[selectedPage];
                if (page) screen.deletePage(page.index + 1, page.widgetIds);
              }}
            />
          ) : (
            <PropertiesPanel
              widget={screen.selectedWidget}
              onChange={screen.updateSelected}
              visuals={
                screen.selectedWidget
                  ? (() => {
                      const actions = screen.widgetActions(screen.selectedWidget);
                      return { options: actions.visuals, onChange: actions.onChangeVisual };
                    })()
                  : undefined
              }
              sections={{
                selected: screen.selectedSection,
                onSelect: screen.selectSection,
                onMove: screen.moveSection,
                onRemove: (widgetId, section) =>
                  screen.setSectionRemoved(widgetId, section, true),
                onRestore: (widgetId, section) =>
                  screen.setSectionRemoved(widgetId, section, false),
              }}
            />
          ),
      };
  // Elements and Widgets in the left sidebar, each with where an added one goes.
  const addPanel = (group: "elements" | "widgets") => group === "widgets" ? (
    <>
      <SavedWidgets onAdd={screen.addSaved} locked={screen.addLocked} />
      {LIVE ? <SuggestedWidgets locked={screen.addLocked} /> : null}
    </>
  ) : (
    <>
      <AddTarget
        page={screen.pageContext}
        reportMode={screen.layoutMode !== "freeform"}
        onClear={screen.clearPageSelection}
      />
      <WidgetPalette
        title={messages.chat[group]}
        items={screen.addElements}
        onAdd={screen.addWidget}
        locked={screen.addLocked}
      />
    </>
  );
  const sheets = {
    doc: screen.reportExport.doc,
    widgets: screen.printWidgets,
    layout: screen.printLayout,
    renderWidget: screen.renderPrintWidget,
    emptyMessage: screen.printEmptyMessage,
  };
  const generateLabel =
    run.total > 0 && !flow.generate.running
      ? messages.flow.generateAgain
      : messages.flow.generate;

  return (
    <>
      {/* data-print-hide: the editor UI is hidden when printing (see the end of globals.css). */}
      {/* relative: absolutely positioned screen-reader text (sr-only) anywhere inside is clipped here,
          so it can never stretch the document and let the whole screen scroll (it did past the
          end of the side panel). */}
      <div
        data-print-hide
        data-entering={entering ? "true" : undefined}
        className="relative flex h-dvh flex-col overflow-hidden bg-page text-foreground"
      >
        <a
          href="#main"
          className="sr-only rounded-sm bg-card px-4 py-2 font-semibold text-primary focus:not-sr-only focus:absolute focus:start-2 focus:top-16 focus:z-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {messages.shell.skipToMain}
        </a>

        <EditorHeader
          created={flow.created}
          line={flow.summary.line}
          details={flow.summary.details}
          onEditRequest={() => flow.form.setOpen(true)}
          onEditInSteps={LIVE ? openGuided : undefined}
          onClearRequest={flow.clearRequest}
          newReport={flow.form.newReport}
          canExport={flow.finalise.exportReady}
          onDownload={screen.reportExport.download}
          exportBusy={screen.reportExport.busy}
          onSettings={hasWidgets ? () => setSettingsOpen(true) : undefined}
        />
        <AppSettingsSheet
          open={settingsOpen}
          onOpenChange={(open) => {
            setTriedLook(null);
            setSettingsOpen(open);
          }}
          onTryTheme={setTriedLook}
          chosen={appSettings.chosen}
          settled={appSettings.settled}
          pages={addressed.filter((page) => isKept(page.id))}
          locked={LIVE && exportReady}
          onSave={appSettings.save}
          onView={() => {
            uiTree.openProduct();
            setPropertiesOpen(true);
          }}
          onCopy={uiTree.application.copy}
          onDownload={uiTree.application.download}
        />
        {/* The workspace is the left sidebar and the canvas only (owner request 2026-12-10). */}
        {/* A layer of its own, so nothing of it (the dock) shows over the preview. */}
        <div className="isolate flex min-h-0 flex-1 flex-col" inert={previewing}>
        <WorkspaceLayout
          sidebarView={sidebarView}
          onSidebarView={setSidebarView}
          onGuided={fromGuided ? undefined : openGuided}
          context={selectionContext}
          tools={{
            elements: addPanel("elements"),
            widgets: addPanel("widgets"),
            templates: LIVE ? (
              <ReportWidgetTemplates locked={screen.addLocked} onAdd={screen.addConfigured} onBlankPage={screen.addBlankPage} />
            ) : (
              <TemplateGallery
                templates={screen.pageTemplates}
                announcement={screen.pageTemplateAnnouncement}
                onApply={screen.applyPageTemplate}
                onBlankPage={screen.addBlankPage}
                pageSelected={screen.selectedPage !== null}
              />
            ),
            layouts: (
              <PageLayoutPanel
                layouts={screen.pageLayouts}
                activeId={screen.pageLayoutActive}
                scopeNote={screen.pageLayoutScope}
                announcement={screen.pageLayoutAnnouncement}
                onChange={screen.changePageLayout}
                open={screen.sectionOpen.pageLayouts}
                onToggle={() => screen.toggleSection("pageLayouts")}
                bare
              />
            ),
          }}
          builder={
            <>
              <CanvasProvider>
                <div className="flex min-h-0 min-w-0 flex-1">
                  <div
                    id="canvas-main"
                    data-enter="zoom"
                    role="region"
                    tabIndex={-1}
                    aria-label={messages.depth.sections.reportBuilder.label}
                    // The workspace's bounding box (owner request 2026-12-11): a framed canvas with a
                    // line on every side; while the pointer or focus is inside, the frame turns primary
                    // with a soft ring, so it is clear the workspace is active. Not colour alone: the
                    // frame also thickens (R-20). Primary on the page 9.9:1.
                    className="@container/canvas workspace-frame relative m-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-none border border-line-strong/40 outline-none"
                  >
                    <div className="relative min-h-0 flex-1">
                      <GenerationOverlay />
                      {/* The layout announcer and the Download button's description stay outside the
                    panel, which is closed (inert) when nothing is selected (R-19). */}
                      <div role="status" aria-live="polite" className="sr-only">
                        {screen.announcement}
                      </div>
                      <span id={PDF_HINT_ID} className="sr-only">
                        {flow.finalise.exportReady
                          ? messages.print.hint
                          : messages.print.needsFinal}
                      </span>
                      {/* The blank canvas's start (owner request 2026-12-10, after Canva's template
                    home), as a modal over the blurred workspace: the templates as tiles and the
                    guided request. Close it to work on the blank canvas; the sidebar keeps
                    Templates and the guided approach. It shows only while the canvas is empty, so a
                    draft opens straight to its canvas. Radix gives the focus trap and Escape (R-21). */}
                      <Sheet
                        open={!hasWidgets && startOpen && router.query.chat !== "open"}
                        onOpenChange={setStartOpen}
                      >
                        <SheetContent
                          side="center"
                          aria-describedby="canvas-start-text"
                          overlayClassName="bg-background/40 backdrop-blur-md"
                          className="w-[min(56rem,calc(100vw-2rem))] gap-0 rounded-[28px] p-6 sm:p-8"
                          onCloseAutoFocus={(event) => {
                            // Opened on arrival, it has no trigger: focus goes to the canvas region.
                            event.preventDefault();
                            document.getElementById("canvas-main")?.focus();
                          }}
                        >
                          <SheetClose asChild>
                            <button
                              type="button"
                              aria-label={messages.pageTemplate.startClose}
                              title={messages.pageTemplate.startClose}
                              className="absolute end-4 top-4 inline-flex size-10 items-center justify-center rounded-button text-ink-muted hover:bg-tint-hover hover:text-ink-heading focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              <X aria-hidden className="size-5" />
                            </button>
                          </SheetClose>
                          <SheetTitle className="px-10 text-center text-3xl leading-tight font-extrabold tracking-[-0.02em] text-ink-heading sm:text-4xl">
                            {messages.pageTemplate.startTitle}
                          </SheetTitle>
                          <p
                            id="canvas-start-text"
                            className="mx-auto mt-2 max-w-xl text-center text-ink-muted"
                          >
                            {messages.pageTemplate.startText}
                          </p>
                          <div className="mt-4 flex justify-center">
                            <button
                              type="button"
                              onClick={() => {
                                // The guided report is a flow of its own (/guided).
                                setStartOpen(false);
                                openGuided();
                              }}
                              className="inline-flex h-10 items-center gap-2 rounded-button border border-line bg-card px-4 text-sm font-semibold text-ink-heading hover:bg-tint-hover focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              <Sparkles
                                aria-hidden
                                className="size-4 text-primary"
                              />
                              {messages.pageTemplate.guided}
                              <span className="font-normal text-ink-muted">
                                · {messages.pageTemplate.guidedHint}
                              </span>
                            </button>
                          </div>
                          <h3 className="mt-6 mb-3 text-lg font-bold text-ink-heading">
                            {messages.pageTemplate.startTemplates}
                          </h3>
                          <TemplateGallery
                            templates={screen.pageTemplates}
                            onApply={(id) => {
                              setStartOpen(false);
                              screen.applyPageTemplate(id);
                            }}
                            columns={3}
                            showBlank={false}
                          />
                        </SheetContent>
                      </Sheet>
                      {/* The pages in the report's own theme and appearance, once chosen in Application settings. Until
                    then they follow the workbench. No box of its own. */}
                      <div
                        data-look={look?.name}
                        data-look-mode={look?.mode}
                        className={look?.mode === "dark" ? "dark contents" : "contents"}
                      >
                        <ReactFlowCanvas
                          widgets={screen.canvasWidgets}
                          selectedId={screen.selectedId}
                          ariaLabel={messages.canvas.label}
                          renderWidget={screen.renderWidget}
                          onSelect={screen.select}
                          onMove={screen.moveWidget}
                          onDropWidget={screen.dropWidget}
                          onReorder={screen.reorderDrop}
                          onResize={screen.resizeWidget}
                          onResizePreview={screen.resizePreview}
                          resizeLimits={screen.resizeLimits}
                          canResize={screen.canResize}
                          sizeLabels={messages.properties.sizes}
                          mode={screen.layoutMode}
                          positions={screen.canvasLayout.positions}
                          pages={screen.canvasLayout.pages}
                          renderPage={screen.renderPage}
                          selectedPage={screen.selectedPage}
                          onSelectPage={screen.togglePage}
                          typingPage={screen.edges.typingPage}
                          placeholders={screen.canvasLayout.placeholders}
                          renderPlaceholder={screen.renderPlaceholder}
                          reveal={screen.revealRequest}
                          refitKey={`${panes.key}${sidebarCollapsed ? 1 : sidebarView === "chat" ? 2 : 0} ${reportId}`}
                          pageCount={screen.layout.pages.length}
                          arrivingIds={screen.seenIds}
                        />
                      </div>
                    </div>

                    {/* Why Clear does nothing, and why Generate is inactive: read out with the buttons. */}
                    {!hasWidgets ? (
                      <span id="clear-canvas-reason" className="sr-only">
                        {messages.clearCanvas.emptyReason}
                      </span>
                    ) : null}
                    {flow.generate.running ? (
                      <span id="generate-busy" className="sr-only">
                        {messages.flow.generateBusy}
                      </span>
                    ) : null}
                    {flow.finalise.killed ? (
                      <span id="generate-killed" className="sr-only">
                        {messages.finalise.killedNote}
                      </span>
                    ) : null}

                    {/* Status message with Undo after a clear (R-10). It stays until used or dismissed. */}
                    {screen.clearNote ? (
                      <UndoNote
                        text={screen.clearNote}
                        undoLabel={messages.clearCanvas.undoLabel}
                        onUndo={screen.undoClear}
                        onDismiss={screen.dismissClearNote}
                      />
                    ) : flow.requestCleared && !flow.form.open ? (
                      <UndoNote
                        text={messages.summary.cleared}
                        undoLabel={messages.summary.undoClear}
                        onUndo={flow.undoClearRequest}
                        onDismiss={flow.dismissRequestCleared}
                      />
                    ) : null}

                    <InfoPopover />

                    {/* The Canva-style text bar (owner request 2026-12-11): only while a text part of
                  the selected widget is picked. Data stays in the right sidebar. */}
                    {screen.edges.target ? (
                      <SectionFormatBar widgetTitle={messages.pageEdges.title} target={screen.edges.target} />
                    ) : screen.selectedWidget && screen.formatTarget ? (
                      <SectionFormatBar
                        widgetTitle={
                          screen.selectedWidget.title ||
                          messages.widget.untitled
                        }
                        target={screen.formatTarget}
                      />
                    ) : null}

                    {/* Nothing can be edited while the report is made. */}
                    {building ? null : <CanvasDock
                      elements={screen.addElements}
                      onAdd={screen.addWidget}
                      saved={LIVE ? savedWidgets : []}
                      onAddSaved={screen.addSaved}
                      addLocked={screen.addLocked}
                      sections={sections}
                      freeform={screen.layoutMode === "freeform"}
                      onFreeform={() =>
                        screen.changeLayoutMode(
                          screen.layoutMode === "freeform"
                            ? "multi"
                            : "freeform",
                        )
                      }
                      anyPaneOpen={anySidebarOpen}
                      onFocus={toggleFocus}
                      onPreview={() => setPreviewing(true)}
                      focusLabel={
                        anySidebarOpen
                          ? messages.panes.focusCanvasLabel
                          : messages.panes.showPanelsLabel
                      }
                      canClear={hasWidgets}
                      onClear={screen.clearCanvas}
                      clearReasonId="clear-canvas-reason"
                      run={
                        hasWidgets
                          ? {
                              label: flow.generate.running
                                ? messages.flow.generating
                                : messages.flow.generate,
                              blocked: generateBlocked,
                              running: flow.generate.running,
                              status: genStatus,
                              describedBy: flow.generate.running
                                ? "generate-busy"
                                : flow.finalise.killed
                                  ? "generate-killed"
                                  : undefined,
                            }
                          : null
                      }
                      onGenerate={onDockGenerate}
                      drawer={{
                        id: "generate-drawer",
                        open: drawerOpen,
                        onClose: closeDrawer,
                        content: (
                          <GenerateDrawer
                            id="generate-drawer"
                            version={version?.number ?? null}
                            onCollapse={() => setDrawerOpen(false)}
                          >
                            <GeneratePanel
                              run={run}
                              visibleText={flow.generate.visibleText}
                              failedNote={flow.generate.failedNote}
                              running={flow.generate.running}
                              simulated={flow.generate.simulated}
                              onGenerate={
                                flow.generate.canGenerate
                                  ? openReview
                                  : undefined
                              }
                              generateLabel={generateLabel}
                              finalise={{
                                ...flow.finalise,
                                onDownload: screen.reportExport.download,
                                exportBusy: screen.reportExport.busy,
                              }}
                            />
                          </GenerateDrawer>
                        ),
                      }}
                    />}

                    {/* The run is announced politely at its start and its end, even with the drawer closed
                  (R-19). */}
                    <div role="status" aria-live="polite" className="sr-only">
                      {flow.finalise.killed
                        ? messages.finalise.killedAnnounce
                        : flow.generate.liveText}
                    </div>
                  </div>
                </div>
              </CanvasProvider>
            </>
          }
        />
        </div>
        {previewing && hasWidgets ? <PreviewReport {...sheets} look={look?.name} onClose={closePreview} /> : null}
      </div>
      <NewReportSheet
        open={flow.form.open}
        onOpenChange={flow.form.setOpen}
        values={flow.form.fields}
        onChange={flow.form.setField}
        step={flow.form.step}
        onContinue={flow.form.onContinue}
        onClear={flow.clearRequest}
        action={flow.created ? messages.request.update : messages.request.create}
        onBack={flow.form.onBack}
        onConfirm={flow.form.onConfirm}
        pending={flow.form.pending}
        failure={flow.form.failure}
      />
      <OutlineReview
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        outline={reviewOpen ? outlinePanel : null}
        widgets={reviewWidgets.length}
        pages={reviewPages}
        cost={reviewCost}
        again={run.total > 0}
        onConfirm={confirmReview}
      />
      {LIVE ? (
        <SectionsSheet
          open={sectionsOpen}
          onOpenChange={setSectionsOpen}
          widgets={screen.widgets}
          economies={economyCount}
          onSave={(next, rewrite) => void organize(next, rewrite)}
        />
      ) : null}
      <EvidencePanel />
      {LIVE ? <LiveProposal /> : <ProposalDialogs />}
      <WidgetExpandDialog
        widget={screen.expandedWidget}
        onClose={screen.closeExpanded}
        renderBody={screen.renderExpandedBody}
      />
      {/* Left out while the form is open: the form is modal and shows its own failure. */}
      {flow.form.open ? null : <LiveNotice />}
      <PrintReport {...sheets} look={look?.name} />
      {/* Word and PowerPoint are made in the browser: their progress and result, said politely. */}
      {/* Outline, widget and section changes (R-19). Always mounted, so a change made while the
          Properties panel shows a widget (move arrows, sections, resize) is still announced. */}
      <div
        role="status"
        aria-live="polite"
        className="sr-only"
        data-outline-status
      >
        {screen.outlineAnnouncement}
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {screen.reportExport.status}
      </div>
    </>
  );
}
