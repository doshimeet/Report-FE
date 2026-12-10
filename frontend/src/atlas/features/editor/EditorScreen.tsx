import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { CanvasProvider } from "@/atlas/canvas/reactflow/CanvasControls";
import { ReactFlowCanvas } from "@/atlas/canvas/reactflow/ReactFlowCanvas";
import { ChatSidebar } from "@/atlas/features/chat/ChatSidebar";
import { EvidencePanel } from "@/atlas/features/evidence/EvidencePanel";
import { LiveNotice } from "@/atlas/live/LiveWidget";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";

import { CanvasDock } from "./CanvasDock";
import { ScorecardScreen } from "@/atlas/features/scorecard/ScorecardScreen";
import { DepthScreen } from "@/atlas/features/depth/DepthScreen";
import { EditorHeader } from "./EditorHeader";
import { EditorSubBar } from "./EditorSubBar";
import { GenerateDrawer } from "./GenerateDrawer";
import { GeneratePanel } from "./GeneratePanel";
import { InfoPopover } from "./InfoPopover";
import { NewReportSheet } from "./NewReportSheet";
import { OutlinePanel } from "./OutlinePanel";
import { AddTarget, PagePanel } from "./PageContext";
import { PageLayoutPanel } from "./PageLayoutPanel";
import { PageTemplatePanel } from "./PageTemplatePanel";
import { PrintReport } from "./PrintReport";
import { EditorRail } from "./EditorRail";
import { PropertiesPanel } from "./PropertiesPanel";
import { WidgetExpandDialog } from "./WidgetExpandDialog";
import { ReportPanel, type ReportPanelTab } from "./ReportPanel";
import { useEditorScreen } from "./use-editor-screen";
import { WidgetPalette } from "./WidgetPalette";

const CHAT_ID = "editor-chat";
const PANEL_ID = "editor-report-panel";

// The editor, laid out as: a 56px header (back, home, the request as the document title, the layout
// mode pill, PDF, account), a 38px sub-bar (chat toggle, live page and widget count, panel toggle),
// then the workspace: the chat on the left (20% of the window, can slide away or take the whole
// workspace in its full view), the dot-grid canvas with its floating dock at the bottom centre, and
// the report panel on the right (Outline, Add and Properties tabs; selecting a widget opens
// Properties). PROPOSED sizes (R-35): header 56px, sub-bar 38px, chat 20% (at least 17rem), panel 20rem.
export function EditorScreen() {
  const screen = useEditorScreen();
  const { flow, panes } = screen;
  const [chatFull, setChatFull] = useState(false);
  const [panelTab, setPanelTab] = useState<ReportPanelTab>("outline");
  // Selecting a widget brings its properties forward (and opens the panel if it was closed). Only
  // when the selection changes, not when the panel is toggled by hand, and not on the Add tab: a
  // widget added from there is selected too, and the palette stays for the next one.
  const selectedId = screen.selectedWidget?.id ?? null;
  const [seenSelected, setSeenSelected] = useState(selectedId);
  if (selectedId !== seenSelected) {
    setSeenSelected(selectedId);
    if (selectedId !== null && panelTab !== "add") setPanelTab("properties");
  }
  // Selecting a page brings its context forward the same way: Properties shows the page, and the
  // Add tab (left as it is) says new widgets go onto it.
  const selectedPage = screen.selectedPage;
  const [seenPage, setSeenPage] = useState(selectedPage);
  if (selectedPage !== seenPage) {
    setSeenPage(selectedPage);
    if (selectedPage !== null && panelTab === "outline") setPanelTab("properties");
  }
  const { right: panelOpen, toggleRight } = panes;
  useEffect(() => {
    if (selectedId !== null && !panelOpen) toggleRight();
    // The pane preference is an external store: only a new selection opens it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);
  const hasWidgets = screen.widgets.length > 0;
  const { run } = flow.generate;
  const generateBlocked = flow.generate.running || flow.finalise.killed;
  // The Generate drawer above the dock. The first press of Generate starts a run and opens it; after
  // that the button opens and closes it.
  const [drawerOpen, setDrawerOpen] = useState(false);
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
  const onDockGenerate = () => {
    if (run.total === 0 && !flow.finalise.killed) {
      flow.startRun();
      setDrawerOpen(true);
    } else {
      setDrawerOpen((open) => !open);
    }
  };
  const generateLabel =
    run.total > 0 && !flow.generate.running ? messages.flow.generateAgain : messages.flow.generate;

  return (
    <>
      {/* data-print-hide: the editor UI is hidden when printing (see the end of globals.css). */}
      {/* relative: absolutely positioned screen-reader text (sr-only) anywhere inside is clipped here,
          so it can never stretch the document and let the whole screen scroll (it did past the
          end of the side panel). */}
      <div data-print-hide className="relative flex h-dvh flex-col overflow-hidden bg-page text-foreground">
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
          newReport={flow.form.newReport}
          canExport={flow.finalise.exportReady}
          onDownload={screen.downloadPdf}
          readingView={screen.readingView}
          onReadingViewChange={screen.setReadingView}
        />
        {/* At a glance shows the scorecard in place of the canvas; In depth shows the canvas. The
            top-bar switch moves between them, and the draft stays in its stores either way. */}
        {screen.readingView === "glance" ? (
          <main id="main" tabIndex={-1} className="min-h-0 flex-1 snap-y snap-proximity overflow-y-auto outline-none">
            <ScorecardScreen />
          </main>
        ) : (
          <DepthScreen
            builder={
          <>
        <EditorSubBar
          panelOpen={panes.right && !chatFull}
          onTogglePanel={() => {
            setChatFull(false);
            panes.toggleRight();
          }}
          panelId={PANEL_ID}
          mode={screen.layoutMode}
          status={screen.status || messages.layout.widgets(screen.widgets.length)}
          announcement={screen.announcement}
          canExport={flow.finalise.exportReady}
          orientation={screen.orientation}
          onOrientationChange={screen.changeOrientation}
        />

        <CanvasProvider>
          <div className="flex min-h-0 min-w-0 flex-1">
            <EditorRail
              chatOpen={panes.left || chatFull}
              chatFull={chatFull}
              chatId={CHAT_ID}
              onToggleChat={() => {
                if (chatFull) setChatFull(false);
                else panes.toggleLeft();
              }}
            />
            <ChatSidebar
              id={CHAT_ID}
              open={panes.left}
              full={chatFull}
              onToggleFull={() => setChatFull((full) => !full)}
            />

            <div
              id="canvas-main"
              role="region"
              aria-label={messages.depth.sections.reportBuilder.label}
              inert={chatFull}
              aria-hidden={chatFull || undefined}
              className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col outline-none"
            >
              <div className="relative min-h-0 flex-1">
                {!hasWidgets ? (
                  // The empty state does not take pointer events (the canvas keeps working
                  // underneath), except for its own button.
                  <div className="pointer-events-none absolute inset-0 z-[1] grid place-items-center p-6">
                    <div className="max-w-sm rounded-2xl border border-border bg-card/90 p-6 text-center shadow-sm backdrop-blur-sm">
                      <p className="text-lg font-semibold text-ink-heading">
                        {flow.created ? messages.newReport.canvasEmpty : messages.newReport.emptyTitle}
                      </p>
                      {flow.created ? null : (
                        <>
                          <p className="mt-1 text-base text-ink-muted">{messages.newReport.emptyBody}</p>
                          <Button
                            type="button"
                            onClick={() => flow.form.setOpen(true)}
                            className="pointer-events-auto mt-4 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            {messages.editorShell.describeReport}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ) : null}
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
                  canResize={screen.canResize}
                  sizeLabels={messages.properties.sizes}
                  mode={screen.layoutMode}
                  positions={screen.canvasLayout.positions}
                  pages={screen.canvasLayout.pages}
                  renderPage={screen.renderPage}
                  selectedPage={screen.selectedPage}
                  onSelectPage={screen.togglePage}
                  orientation={screen.orientation}
                  placeholders={screen.canvasLayout.placeholders}
                  renderPlaceholder={screen.renderPlaceholder}
                  reveal={screen.revealRequest}
                  refitKey={`${panes.key}${chatFull ? 1 : 0}${screen.layout.pages.length}`}
                />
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
                <div
                  role="status"
                  className="absolute inset-x-4 bottom-20 z-10 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 shadow-md"
                >
                  <span className="text-sm">{screen.clearNote}</span>
                  <Button
                    type="button"
                    size="sm"
                    aria-label={messages.clearCanvas.undoLabel}
                    onClick={screen.undoClear}
                    className="focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {messages.clearCanvas.undo}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={messages.clearCanvas.dismiss}
                    onClick={screen.dismissClearNote}
                    className="focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <X aria-hidden />
                  </Button>
                </div>
              ) : null}

              <InfoPopover />

              <CanvasDock
                items={screen.paletteItems}
                onAdd={screen.addWidget}
                anyPaneOpen={panes.anyOpen}
                onFocus={panes.focusCanvas}
                focusLabel={
                  panes.anyOpen ? messages.panes.focusCanvasLabel : messages.panes.showPanelsLabel
                }
                canClear={hasWidgets}
                onClear={screen.clearCanvas}
                clearReasonId="clear-canvas-reason"
                run={
                  hasWidgets
                    ? {
                        label: flow.generate.running ? messages.flow.generating : messages.flow.generate,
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
                        onGenerate={flow.generate.canGenerate ? flow.startRun : undefined}
                        generateLabel={generateLabel}
                        finalise={{ ...flow.finalise, onDownload: screen.downloadPdf }}
                      />
                    </GenerateDrawer>
                  ),
                }}
              />

              {/* The run is announced politely at its start and its end, even with the drawer closed
                  (R-19). */}
              <div role="status" aria-live="polite" className="sr-only">
                {flow.finalise.killed ? messages.finalise.killedAnnounce : flow.generate.liveText}
              </div>

            </div>

            {chatFull ? null : (
              <ReportPanel
                id={PANEL_ID}
                open={panes.right}
                tab={panelTab}
                onTab={setPanelTab}
                outline={
                  <OutlinePanel
                    groups={screen.outline}
                    selectedId={screen.selectedId}
                    announcement={screen.outlineAnnouncement}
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
                }
                add={
                  <>
                    <AddTarget
                      page={screen.pageContext}
                      reportMode={screen.layoutMode !== "freeform"}
                      onClear={screen.clearPageSelection}
                    />
                    <WidgetPalette items={screen.paletteItems} onAdd={screen.addWidget} />
                    <PageLayoutPanel
                      layouts={screen.pageLayouts}
                      activeId={screen.pageLayoutActive}
                      scopeNote={screen.pageLayoutScope}
                      announcement={screen.pageLayoutAnnouncement}
                      onChange={screen.changePageLayout}
                      open={screen.sectionOpen.pageLayouts}
                      onToggle={() => screen.toggleSection("pageLayouts")}
                    />
                    <PageTemplatePanel
                      templates={screen.pageTemplates}
                      announcement={screen.pageTemplateAnnouncement}
                      onApply={screen.applyPageTemplate}
                      onBlankPage={screen.addBlankPage}
                      pageSelected={screen.selectedPage !== null}
                      open={screen.sectionOpen.pageTemplates}
                      onToggle={() => screen.toggleSection("pageTemplates")}
                    />
                  </>
                }
                properties={
                  screen.pageContext && !screen.selectedWidget ? (
                    <PagePanel
                      page={screen.pageContext}
                      onSelectWidget={screen.outlineSelect}
                      onAddHere={() => setPanelTab("add")}
                      onDelete={() => {
                        const page = selectedPage === null ? undefined : screen.layout.pages[selectedPage];
                        if (page) screen.deletePage(page.index + 1, page.widgetIds);
                      }}
                      onClear={screen.clearPageSelection}
                    />
                  ) : (
                    <PropertiesPanel widget={screen.selectedWidget} onChange={screen.updateSelected} />
                  )
                }
              />
            )}
          </div>
        </CanvasProvider>
          </>
            }
          />
        )}
      </div>
      <NewReportSheet
        open={flow.form.open}
        onOpenChange={flow.form.setOpen}
        values={flow.form.fields}
        onChange={flow.form.setField}
        step={flow.form.step}
        onContinue={flow.form.onContinue}
        onBack={flow.form.onBack}
        onConfirm={flow.form.onConfirm}
        pending={flow.form.pending}
        failure={flow.form.failure}
      />
      <EvidencePanel />
      <WidgetExpandDialog
        widget={screen.expandedWidget}
        onClose={screen.closeExpanded}
        renderBody={screen.renderExpandedBody}
      />
      {/* Left out while the form is open: the form is modal and shows its own failure. */}
      {flow.form.open ? null : <LiveNotice />}
      <PrintReport
        widgets={screen.printWidgets}
        layout={screen.printLayout}
        renderWidget={screen.renderPrintWidget}
        emptyMessage={screen.printEmptyMessage}
      />
    </>
  );
}
