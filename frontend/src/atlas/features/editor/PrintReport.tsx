import { memo, type ReactNode } from "react";

import type { LayoutResult, PageFrame } from "@/atlas/domain/layout";
import { widgetHeight, widgetWidth, type WidgetModel } from "@/atlas/domain/widget";

import { PageSheet } from "./PageSheet";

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
// TODO (R-36): export is PDF only. Do not add other formats here.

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
    a.widget.content === b.widget.content
);

function PrintPage({
  page,
  pageCount,
  widgets,
  layout,
  renderWidget,
  emptyMessage,
}: {
  page: PageFrame;
  pageCount: number;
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
      <PageSheet page={page} pageCount={pageCount} emptyText={emptyMessage} />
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
    </section>
  );
}

export function PrintReport({
  widgets,
  layout,
  renderWidget,
  emptyMessage,
}: {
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
    <div data-print-report aria-hidden="true" inert>
      <style>{pageRule}</style>
      {layout.pages.map((page) => (
        <PrintPage
          key={page.id}
          page={page}
          pageCount={layout.pageCount}
          widgets={byId}
          layout={layout}
          renderWidget={renderWidget}
          emptyMessage={emptyMessage}
        />
      ))}
    </div>
  );
}
