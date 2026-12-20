import { memo, type ReactNode } from "react";

import type { LayoutResult, PageFrame } from "@/development-dataworkbench/domain/layout";
import { FRONT_PAGES, type ExportDocument } from "@/development-dataworkbench/domain/report-export";
import { widgetHeight, widgetWidth, type WidgetModel } from "@/development-dataworkbench/domain/widget";

import { StaticChartsContext } from "@/components/ui/charts/static-charts";

import { PrintContents, PrintCover, PrintFooter, PrintHeader } from "./PrintChrome";

// CLIENT-SIDE STOPGAP for the PDF export. The real export is a server job (Spec F9; the contract is
// open, R-39). Until it exists, this renders the whole report as multi-page sheets, always, whatever
// the editing layout mode is, and the "Download PDF" button calls `window.print()`, so the browser's
// print dialog saves it as a PDF. The print rules are at the end of `globals.css`.
//
// On screen the container sits off-screen at its real size (not `display: none`, which would give
// every chart a zero width), and is `aria-hidden` and `inert`, so assistive technology and the
// keyboard ignore it. It renders the same WidgetShell and registry Body components as the canvas.
//
// R-11: a hidden widget is excluded from outputs. The caller passes the VISIBLE widgets only and
// computes the layout from them, so hidden widgets leave no gap. If none is visible, one empty page
// is printed with `emptyMessage`.
// Owner request 2026-12-10 (overrides R-36 "Export is PDF only"): the printed PDF starts with a cover
// and a contents page and has a header and footer on every report page (PrintChrome), the same
// structure as the Word file. Word and PowerPoint capture each widget from this copy as a picture
// (`data-print-widget`, see export/capture.ts), so all three show the same widgets.

type RenderWidget = (widget: WidgetModel, selected: boolean) => ReactNode;

// A moved widget gets a new object. Its stored position is irrelevant here (the layout decides), so
// skip re-rendering the chart when only that changed. Without this, dragging in freeform would
// re-render every chart in the hidden report on each pointer move.
const PrintWidget = memo(
  function PrintWidget({
    widget,
    left,
    top,
    renderWidget,
  }: {
    widget: WidgetModel;
    left: number;
    top: number;
    renderWidget: RenderWidget;
  }) {
    return (
      <div
        data-print-widget={widget.id}
        style={{
          position: "absolute",
          insetInlineStart: left,
          insetBlockStart: top,
          inlineSize: widgetWidth(widget),
          blockSize: widgetHeight(widget),
        }}
      >
        {renderWidget(widget, false)}
      </div>
    );
  },
  (a, b) =>
    a.left === b.left &&
    a.top === b.top &&
    a.renderWidget === b.renderWidget &&
    a.widget.size === b.widget.size &&
    a.widget.width === b.widget.width &&
    a.widget.height === b.widget.height &&
    a.widget.title === b.widget.title &&
    a.widget.description === b.widget.description &&
    a.widget.citation === b.widget.citation &&
    a.widget.isSample === b.widget.isSample &&
    // Generate clears `proposed` and may keep the same content object, so it is compared too.
    a.widget.proposed === b.widget.proposed &&
    a.widget.sections === b.widget.sections &&
    a.widget.content === b.widget.content
);

function PrintPage({
  page,
  doc,
  widgets,
  layout,
  renderWidget,
  emptyMessage,
}: {
  page: PageFrame;
  doc: ExportDocument;
  emptyMessage: string;
  widgets: Map<string, WidgetModel>;
  layout: LayoutResult;
  renderWidget: RenderWidget;
}) {
  return (
    <section
      data-print-page
      style={{
        position: "relative",
        inlineSize: page.size.width,
        blockSize: page.size.height,
        overflow: "hidden",
      }}
      className="border border-border bg-card"
    >
      <PrintHeader doc={doc} />
      {page.widgetIds.length === 0 ? (
        <p className="absolute inset-0 grid place-items-center p-16 text-center text-lg text-ink-muted">
          {emptyMessage}
        </p>
      ) : null}
      {page.widgetIds.map((id) => {
        const widget = widgets.get(id);
        const position = layout.positions[id];
        if (!widget || !position) return null;
        return (
          <PrintWidget
            key={id}
            widget={widget}
            // Page-local coordinates: the layout positions are in canvas space.
            left={position.x - page.origin.x}
            top={position.y - page.origin.y}
            renderWidget={renderWidget}
          />
        );
      })}
      <PrintFooter doc={doc} number={page.index + 1 + FRONT_PAGES} />
    </section>
  );
}

export function PrintReport({
  widgets,
  layout,
  renderWidget,
  emptyMessage,
  doc,
}: {
  /** The cover, contents and page chrome, shared with the Word and PowerPoint files. */
  doc: ExportDocument;
  /** The visible widgets only (R-11). */
  widgets: WidgetModel[];
  /** Must be `computeLayout(widgets, "multi")` for those same visible widgets. */
  layout: LayoutResult;
  renderWidget: RenderWidget;
  /** Text for the empty page when no widget is visible. */
  emptyMessage: string;
}) {
  const byId = new Map(widgets.map((widget) => [widget.id, widget]));
  const first = layout.pages[0];
  // One @page rule with a custom size equal to one page and no margin. It is generated from the
  // layout constants (a CSS variable cannot be used inside @page), so it cannot drift from them.
  const pageRule = first
    ? `@page { size: ${first.size.width}px ${first.size.height}px; margin: 0; }`
    : "";
  return (
    // Charts here draw without animation: off-screen, it never runs and they stayed empty.
    <StaticChartsContext.Provider value={true}>
      <div data-print-report aria-hidden="true" inert>
        <style>{pageRule}</style>
        {first ? <PrintCover doc={doc} size={first.size} /> : null}
        {first ? <PrintContents doc={doc} size={first.size} /> : null}
        {layout.pages.map((page) => (
          <PrintPage
            key={page.id}
            page={page}
            doc={doc}
            widgets={byId}
            layout={layout}
            renderWidget={renderWidget}
            emptyMessage={emptyMessage}
          />
        ))}
      </div>
    </StaticChartsContext.Provider>
  );
}
