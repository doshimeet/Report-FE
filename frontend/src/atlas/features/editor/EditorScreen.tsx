import { ReactFlowCanvas } from "@/atlas/canvas/reactflow/ReactFlowCanvas";
import { AppBar } from "@/atlas/features/shell/AppBar";
import { AppFooter } from "@/atlas/features/shell/AppFooter";
import { SideNav } from "@/atlas/features/shell/SideNav";
import { messages } from "@/atlas/platform/messages";

import { LayoutToolbar } from "./LayoutToolbar";
import { PageLayoutPanel } from "./PageLayoutPanel";
import { PageTemplatePanel } from "./PageTemplatePanel";
import { OutlinePanel } from "./OutlinePanel";
import { PrintReport } from "./PrintReport";
import { PropertiesPanel } from "./PropertiesPanel";
import { useEditorScreen } from "./use-editor-screen";
import { WidgetPalette } from "./WidgetPalette";

// Three panes: widget palette, canvas (with a layout toolbar above it), properties.
// PROPOSED pane widths (R-35): 18rem (widened from 16rem so outline rows fit) and 20rem.
export function EditorScreen() {
  const screen = useEditorScreen();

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
      <AppBar withNav />
      <div className="flex min-h-0 flex-1">
      <SideNav />
      <div className="grid min-w-0 flex-1 grid-cols-[18rem_minmax(0,1fr)_20rem]">
        {/* Left pane: back link, then the foldable palette, page layouts and page templates, then the always-open outline (R-17). */}
        <aside
          aria-label={messages.outline.paneLabel}
          className="relative flex min-h-0 flex-col overflow-y-auto border-e border-border bg-card"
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
        <main id="main" tabIndex={-1} className="flex h-full min-h-0 min-w-0 flex-col outline-none">
          <LayoutToolbar
            mode={screen.layoutMode}
            status={screen.status}
            announcement={screen.announcement}
            onModeChange={screen.changeLayoutMode}
            onDownload={screen.downloadPdf}
          />
          <div className="min-h-0 flex-1">
            <ReactFlowCanvas
              widgets={screen.widgets}
              selectedId={screen.selectedId}
              ariaLabel={messages.canvas.label}
              renderWidget={screen.renderWidget}
              onSelect={screen.select}
              onMove={screen.moveWidget}
              onDropWidget={screen.dropWidget}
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
            />
          </div>
        </main>
        <PropertiesPanel
          widget={screen.selectedWidget}
          onChange={screen.updateSelected}

        />
      </div>
      </div>
      <AppFooter />
      </div>
      <PrintReport
        widgets={screen.printWidgets}
        layout={screen.printLayout}
        renderWidget={screen.renderPrintWidget}
        emptyMessage={screen.printEmptyMessage}
      />
    </>
  );
}
