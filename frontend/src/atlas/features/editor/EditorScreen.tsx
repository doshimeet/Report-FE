import { useState } from "react";
import { X } from "lucide-react";

import { CanvasProvider } from "@/atlas/canvas/reactflow/CanvasControls";
import { ReactFlowCanvas } from "@/atlas/canvas/reactflow/ReactFlowCanvas";
import { EvidencePanel } from "@/atlas/features/evidence/EvidencePanel";
import { LiveNotice } from "@/atlas/live/LiveWidget";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";

import { CanvasDock } from "./CanvasDock";
import { ClarifyChat } from "./ClarifyChat";
import { CollapsiblePane } from "./CollapsiblePane";
import { EditorHeader } from "./EditorHeader";
import { EditorSubBar } from "./EditorSubBar";
import { GenerateDrawer } from "./GenerateDrawer";
import { GeneratePanel } from "./GeneratePanel";
import { InfoPopover } from "./InfoPopover";
import { LeftSidebar } from "./LeftSidebar";
import { NewReportSheet } from "./NewReportSheet";
import { OutlinePanel } from "./OutlinePanel";
import { PageLayoutPanel } from "./PageLayoutPanel";
import { PageTemplatePanel } from "./PageTemplatePanel";
import { PrintReport } from "./PrintReport";
import { PropertiesPanel } from "./PropertiesPanel";
import { useEditorScreen } from "./use-editor-screen";
import { WidgetPalette } from "./WidgetPalette";

const SIDEBAR_ID = "editor-left-sidebar";

// The editor, laid out as: a 56px header (back, home, the request as the document title, the layout
// mode pill, PDF, account), a 38px sub-bar (sidebar toggle, live page and widget count), then the
// workspace: the left sidebar (Outline and Add tabs), the dot-grid canvas with its floating dock at
// the bottom centre, and the Properties pane on the right while a widget is selected.
// PROPOSED sizes (R-35): header 56px, sub-bar 38px, sidebar 260px, Properties 20rem.
export function EditorScreen() {
  const screen = useEditorScreen();
  const { flow, panes } = screen;
  // The Properties pane is there only while a widget is selected.
  const showProperties = screen.selectedWidget !== null;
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
      <div data-print-hide className="flex h-dvh flex-col overflow-hidden bg-page text-foreground">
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
          mode={screen.layoutMode}
          onModeChange={screen.changeLayoutMode}
          canExport={flow.finalise.exportReady}
          onDownload={screen.downloadPdf}
        />
        <EditorSubBar
          sidebarOpen={panes.left}
          onToggleSidebar={panes.toggleLeft}
          sidebarId={SIDEBAR_ID}
          mode={screen.layoutMode}
          onModeChange={screen.changeLayoutMode}
          status={screen.status || messages.layout.widgets(screen.widgets.length)}
          announcement={screen.announcement}
          canExport={flow.finalise.exportReady}
          orientation={screen.orientation}
          onOrientationChange={screen.changeOrientation}
        />

        <CanvasProvider>
          <div className="flex min-h-0 min-w-0 flex-1">
            <LeftSidebar
              id={SIDEBAR_ID}
              open={panes.left}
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
            />

            <main
              id="main"
              tabIndex={-1}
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
                  widgets={screen.widgets}
                  selectedId={screen.selectedId}
                  ariaLabel={messages.canvas.label}
                  renderWidget={screen.renderWidget}
                  onSelect={screen.select}
                  onMove={screen.moveWidget}
                  onDropWidget={screen.dropWidget}
                  onReorder={screen.reorderDrop}
                  onResize={screen.resizeWidget}
                  canResize={screen.canResize}
                  sizeLabels={messages.properties.sizes}
                  mode={screen.layoutMode}
                  positions={screen.layout.positions}
                  pages={screen.layout.pages}
                  renderPage={screen.renderPage}
                  selectedPage={screen.selectedPage}
                  onSelectPage={screen.togglePage}
                  orientation={screen.orientation}
                  placeholders={screen.placeholders}
                  renderPlaceholder={screen.renderPlaceholder}
                  reveal={screen.revealRequest}
                  refitKey={`${panes.key}${showProperties ? 1 : 0}${screen.layout.pages.length}`}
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

              <ClarifyChat />
            </main>

            {showProperties ? (
              <div
                style={{ width: panes.right ? "20rem" : "2.75rem" }}
                className="flex min-h-0 shrink-0 flex-col motion-safe:transition-[width] motion-safe:duration-200"
              >
                <CollapsiblePane
                  id="pane-right"
                  side="end"
                  open={panes.right}
                  onToggle={panes.toggleRight}
                  collapseLabel={messages.panes.rightCollapse}
                  expandLabel={messages.panes.rightExpand}
                  railText={messages.panes.rightRail}
                >
                  <PropertiesPanel widget={screen.selectedWidget} onChange={screen.updateSelected} />
                </CollapsiblePane>
              </div>
            ) : null}
          </div>
        </CanvasProvider>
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
