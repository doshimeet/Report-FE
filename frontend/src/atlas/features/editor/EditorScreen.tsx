import { Eraser, Maximize2, Minimize2, Plus, X } from "lucide-react";

import { ReactFlowCanvas } from "@/atlas/canvas/reactflow/ReactFlowCanvas";
import { SignInButton } from "@/atlas/features/auth/SignInButton";
import { EvidencePanel } from "@/atlas/features/evidence/EvidencePanel";
import { AppBar } from "@/atlas/features/shell/AppBar";
import { AppFooter } from "@/atlas/features/shell/AppFooter";
import { SideNav } from "@/atlas/features/shell/SideNav";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";

import { ClarifyChat } from "./ClarifyChat";
import { CollapsiblePane } from "./CollapsiblePane";
import { GeneratePanel } from "./GeneratePanel";
import { LayoutToolbar } from "./LayoutToolbar";
import { PageLayoutPanel } from "./PageLayoutPanel";
import { PageTemplatePanel } from "./PageTemplatePanel";
import { OutlinePanel } from "./OutlinePanel";
import { PrintReport } from "./PrintReport";
import { PropertiesPanel } from "./PropertiesPanel";
import { NewReportSheet } from "./NewReportSheet";
import { RequestSummary } from "./RequestSummary";
import { useEditorScreen } from "./use-editor-screen";
import { WidgetPalette } from "./WidgetPalette";

// Three panes: widget palette, canvas (with a layout toolbar above it), properties.
// PROPOSED pane widths (R-35): 18rem (widened from 16rem so outline rows fit) and 20rem.
export function EditorScreen() {
  const screen = useEditorScreen();
  const { flow } = screen;

  const { panes } = screen;

  return (
    <>
      {/* data-print-hide: the editor UI is hidden when printing (see the end of globals.css). */}
      <div data-print-hide className="flex h-dvh flex-col bg-background text-foreground">
      <a
        href="#main"
        className="sr-only rounded-sm bg-card px-4 py-2 font-semibold text-primary focus:not-sr-only focus:absolute focus:start-2 focus:top-[calc(var(--bar-height)+0.5rem)] focus:z-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {messages.shell.skipToMain}
      </a>
      <AppBar withNav>
        <SignInButton />
      </AppBar>
      <div className="flex min-h-0 flex-1">
      <SideNav />
      {/* Once a report exists, its request sits in one line under the app bar, across the whole
          content area. */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {flow.created ? (
        <RequestSummary
          line={flow.summary.line}
          details={flow.summary.details}
          onEdit={() => flow.form.setOpen(true)}
        />
      ) : null}
      <div
        // Each side pane collapses to a 2.75rem rail and the canvas takes the freed width.
        style={{
          gridTemplateColumns: `${panes.left ? "18rem" : "2.75rem"} minmax(0,1fr) ${panes.right ? "20rem" : "2.75rem"}`,
        }}
        className="grid min-h-0 min-w-0 flex-1 motion-safe:transition-[grid-template-columns] motion-safe:duration-200"
      >
        <CollapsiblePane
          id="pane-left"
          side="start"
          open={panes.left}
          onToggle={panes.toggleLeft}
          collapseLabel={messages.panes.leftCollapse}
          expandLabel={messages.panes.leftExpand}
          railText={messages.panes.leftRail}
        >
        {/* Left pane: back link, then the foldable palette, page layouts and page templates, then the always-open outline (R-17). */}
        <aside
          aria-label={messages.outline.paneLabel}
          className="relative flex min-h-0 flex-1 flex-col overflow-y-auto"
        >
          <WidgetPalette
            items={screen.paletteItems}
            onAdd={screen.addWidget}
            open={screen.sectionOpen.widgets}
            onToggle={() => screen.toggleSection("widgets")}
          />
          <PageLayoutPanel
            layouts={screen.pageLayouts}
            activeId={screen.pageLayoutId}
            announcement={screen.pageLayoutAnnouncement}
            onChange={screen.changePageLayout}
            open={screen.sectionOpen.pageLayouts}
            onToggle={() => screen.toggleSection("pageLayouts")}
          />
          <PageTemplatePanel
            templates={screen.pageTemplates}
            announcement={screen.pageTemplateAnnouncement}
            iconFor={screen.iconFor}
            onApply={screen.applyPageTemplate}
            open={screen.sectionOpen.pageTemplates}
            onToggle={() => screen.toggleSection("pageTemplates")}
          />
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
            onUndo={screen.undoDelete}
          />
        </aside>
        </CollapsiblePane>
        <main id="main" tabIndex={-1} className="relative flex h-full min-h-0 min-w-0 flex-col outline-none">
          <LayoutToolbar
            mode={screen.layoutMode}
            status={screen.status}
            announcement={screen.announcement}
            onModeChange={screen.changeLayoutMode}
            onDownload={screen.downloadPdf}
            canExport={flow.finalise.exportReady}
            open={panes.layout}
            onToggle={panes.toggleLayout}
          />
          <div className="relative min-h-0 flex-1">
            {/* Canvas controls, top-start: new report, focus canvas, clear canvas. One flex row, so
                they never overlap each other whatever their text width. */}
            <div className="absolute start-3 top-3 z-10 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="icon-lg"
                aria-label={messages.newReport.open}
                onClick={() => flow.form.setOpen(true)}
                className="rounded-full shadow-md focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Plus aria-hidden className="size-6" />
              </Button>
              {/* Focus canvas: collapses every pane in one press, and shows them again. The button
                  stays where it is, so focus is not lost. */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={panes.anyOpen ? messages.panes.focusCanvasLabel : messages.panes.showPanelsLabel}
                onClick={panes.focusCanvas}
                className="bg-card shadow-sm focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {panes.anyOpen ? <Maximize2 aria-hidden /> : <Minimize2 aria-hidden />}
                {panes.anyOpen ? messages.panes.focusCanvas : messages.panes.showPanels}
              </Button>
              {/* Clear canvas: one click, no confirmation. aria-disabled (not disabled) keeps focus
                  on it, and the reason is read out when the canvas is empty. */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-clear-canvas
                aria-disabled={screen.widgets.length === 0}
                aria-describedby={screen.widgets.length === 0 ? "clear-canvas-reason" : undefined}
                onClick={() => {
                  if (screen.widgets.length > 0) screen.clearCanvas();
                }}
                className={`bg-card shadow-sm focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring ${screen.widgets.length === 0 ? "opacity-60" : ""}`}
              >
                <Eraser aria-hidden />
                {messages.clearCanvas.label}
              </Button>
              {screen.widgets.length === 0 ? (
                <span id="clear-canvas-reason" className="sr-only">
                  {messages.clearCanvas.emptyReason}
                </span>
              ) : null}
            </div>
            {screen.widgets.length === 0 ? (
              // Decorative-free empty state: it does not take pointer events, so the canvas keeps
              // working underneath.
              <div className="pointer-events-none absolute inset-0 z-[1] grid place-items-center p-6">
                <div className="max-w-sm rounded-lg border border-line bg-card p-6 text-center shadow-sm">
                  <p className="text-lg font-semibold text-ink-heading">
                    {flow.created ? messages.newReport.canvasEmpty : messages.newReport.emptyTitle}
                  </p>
                  {flow.created ? null : (
                    <p className="mt-1 text-base text-ink-muted">{messages.newReport.emptyBody}</p>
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
              placeholders={screen.placeholders}
              renderPlaceholder={screen.renderPlaceholder}
              reveal={screen.revealRequest}
              refitKey={panes.key}
            />
          </div>
          {/* Status message with Undo after a clear (R-10). It stays until used or dismissed. It
              only shows while the canvas is empty, when the Generate card is absent. */}
          {screen.clearNote ? (
            <div
              role="status"
              className="absolute inset-x-4 bottom-4 z-10 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 shadow-md"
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
          <ClarifyChat
            leading={
              // Generate is shown only while the canvas has widgets: with nothing to generate it is
              // absent, not disabled.
              screen.widgets.length > 0 ? (
                <GeneratePanel
                  {...flow.generate}
                  onGenerate={flow.startRun}
                  finalise={{ ...flow.finalise, onDownload: screen.downloadPdf }}
                />
              ) : null
            }
          />
        </main>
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
      </div>
      </div>
      <AppFooter />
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
      />
      <EvidencePanel />
      <PrintReport
        widgets={screen.printWidgets}
        layout={screen.printLayout}
        renderWidget={screen.renderPrintWidget}
        emptyMessage={screen.printEmptyMessage}
      />
    </>
  );
}
