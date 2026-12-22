import { useMemo, type CSSProperties } from "react";

import { StaticChartsContext } from "@/components/ui/charts/static-charts";
import { packRows } from "@/development-dataworkbench/domain/layout";
import {
  PAGE_WIDTH,
  WIDGET_GAP,
  cardToneFor,
  fitsContent,
  isElement,
  widgetHeight,
  widgetWidth,
  type WidgetModel,
} from "@/development-dataworkbench/domain/widget";
import { elementCaption } from "@/development-dataworkbench/features/widget-shell/element-caption";
import type { ApiReport } from "@/development-dataworkbench/services";

import { ElementCard } from "./ElementCard";
import { ViewerHostProvider, type ViewerHost } from "./host";
import { WidgetBoundary } from "./WidgetBoundary";
import { WidgetCard } from "./WidgetCard";
import { WidgetContent } from "./WidgetContent";
import { toModel } from "./widget-model";

/** The JSON of a product: the part of a report the viewer draws. */
export type ProductReport = Pick<ApiReport, "title" | "claims" | "pages">;

/** Its share of the row, with the gaps taken out, so a full row is as wide as the page. */
const shareOf = (widget: WidgetModel) => (widgetWidth(widget) + WIDGET_GAP) / (PAGE_WIDTH + WIDGET_GAP);

function ProductWidget({ widget, claims }: { widget: WidgetModel; claims: ProductReport["claims"] }) {
  const bare = isElement(widget.content.kind);
  const fits = fitsContent(widget);
  const share = shareOf(widget);
  const content = (
    <WidgetBoundary resetKey={widget.content}>
      <WidgetContent widget={widget} claims={claims} bare={bare} />
    </WidgetBoundary>
  );
  return (
    <div
      data-product-widget={widget.id}
      // One under the other on a narrow screen, side by side as on the canvas on a wide one.
      className="w-full min-w-0 @[44rem]:w-(--share)"
      style={
        {
          "--share": `calc((100% + ${WIDGET_GAP}px) * ${share} - ${WIDGET_GAP}px)`,
          // A text or a figure is as high as its words, which wrap differently at another width.
          height: fits ? undefined : widgetHeight(widget),
        } as CSSProperties
      }
    >
      {bare ? (
        <ElementCard widget={widget} caption={elementCaption(widget)} fits={fits}>
          {content}
        </ElementCard>
      ) : (
        <WidgetCard widget={widget} tone={cardToneFor(widget.content.kind)}>
          {content}
        </WidgetCard>
      )}
    </div>
  );
}

/**
 * A dashboard made in the workbench, from its JSON, to read and not to change. It has no editing code: a
 * change is made in the workbench. `host` must keep its identity between draws (a constant or a memo).
 */
export function ProductViewer({ report, host }: { report: ProductReport; host: ViewerHost }) {
  const pages = useMemo(
    () =>
      report.pages
        .map((page) => ({
          id: page.id,
          title: page.title,
          // What is hidden, or has no data, is not part of the product (R-11).
          rows: packRows(
            page.widgets
              .filter((widget) => widget.state !== "hidden" && widget.content !== null)
              .map((widget, index) => toModel(widget, index, false)),
            false
          ),
        }))
        .filter((page) => page.rows.length > 0),
    [report.pages]
  );
  return (
    <ViewerHostProvider value={host}>
      <StaticChartsContext.Provider value={true}>
        <div data-product-viewer className="@container flex w-full flex-col gap-10">
          {pages.map((page) => (
            <section key={page.id} aria-label={page.title || report.title} className="flex flex-col gap-6">
              {pages.length > 1 && page.title ? (
                <h2 className="text-lg font-semibold text-ink-heading">{page.title}</h2>
              ) : null}
              {page.rows.map((row) => (
                <div key={row.items[0].id} className="flex flex-wrap items-start gap-6">
                  {row.items.map((widget) => (
                    <ProductWidget key={widget.id} widget={widget} claims={report.claims} />
                  ))}
                </div>
              ))}
            </section>
          ))}
        </div>
      </StaticChartsContext.Provider>
    </ViewerHostProvider>
  );
}
