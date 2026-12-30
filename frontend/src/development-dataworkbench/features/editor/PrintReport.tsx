import { Fragment, memo, type ReactNode } from "react";

import type { LayoutResult, PageFrame } from "@/development-dataworkbench/domain/layout";
import { FRONT_PAGES, type ExportDocument } from "@/development-dataworkbench/domain/report-export";
import { messages } from "@/development-dataworkbench/platform/messages";
import { widgetHeight, widgetWidth, type WidgetModel } from "@/development-dataworkbench/domain/widget";

import { StaticChartsContext } from "@/components/ui/charts/static-charts";

import { PageEdge } from "./PageEdge";
import { PrintContents, PrintCover } from "./PrintChrome";

// The copy of the report every download is made from (owner request 2026-12-29: a download keeps the format of the
// canvas). It renders the whole report as multi-page sheets, always, whatever the editing layout mode is: the PDF is
// these sheets (export/pdf.ts), and printing from the browser gives the same. The print rules are at the end of
// `globals.css`.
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
  const number = page.index + 1 + FRONT_PAGES;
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
      <PageEdge place="header" edges={doc.edges} page={number} pages={doc.totalPages} />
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
      <PageEdge place="footer" edges={doc.edges} page={number} pages={doc.totalPages} />
    </section>
  );
}

export interface ReportSheets {
  /** The cover, contents and page chrome, shared with the Word and PowerPoint files. */
  doc: ExportDocument;
  /** The visible widgets only (R-11). */
  widgets: WidgetModel[];
  /** Must be `computeLayout(widgets, "multi")` for those same visible widgets. */
  layout: LayoutResult;
  renderWidget: RenderWidget;
  /** Text for the empty page when no widget is visible. */
  emptyMessage: string;
}

/** The pages of a download, in their order. Preview shows the same ones (owner request 2026-12-29). */
export function reportSheets({ doc, widgets, layout, renderWidget, emptyMessage }: ReportSheets): { id: string; label: string; node: ReactNode }[] {
  const byId = new Map(widgets.map((widget) => [widget.id, widget]));
  const m = messages.preview;
  return [
    { id: "cover", label: m.cover, node: <PrintCover doc={doc} size={doc.pageSize} /> },
    { id: "contents", label: messages.export.contents, node: <PrintContents doc={doc} size={doc.pageSize} /> },
    ...layout.pages.map((page) => ({
      id: page.id,
      label: m.page(page.index + 1 + FRONT_PAGES),
      node: <PrintPage page={page} doc={doc} widgets={byId} layout={layout} renderWidget={renderWidget} emptyMessage={emptyMessage} />,
    })),
  ];
}

export function PrintReport({
  look,
  ...report
}: ReportSheets & {
  /** The theme chosen for the report in Application settings, as on the canvas. A file is always light, for paper. */
  look?: string;
}) {
  const first = report.layout.pages[0];
  // One @page rule with a custom size equal to one page and no margin. It is generated from the
  // layout constants (a CSS variable cannot be used inside @page), so it cannot drift from them.
  const pageRule = first
    ? `@page { size: ${first.size.width}px ${first.size.height}px; margin: 0; }`
    : "";
  return (
    // Charts here draw without animation: off-screen, it never runs and they stayed empty.
    <StaticChartsContext.Provider value={true}>
      {/* data-print-copy: the one the downloads read, not the pages Preview shows. */}
      <div data-print-report data-print-copy aria-hidden="true" inert>
        <style>{pageRule}</style>
        <div data-look={look}>
          {first ? reportSheets(report).map(({ id, node }) => <Fragment key={id}>{node}</Fragment>) : null}
        </div>
      </div>
    </StaticChartsContext.Provider>
  );
}
