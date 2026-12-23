import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { BarChartView } from "@/components/ui/charts/bar-chart";
import { ChartDataTable } from "@/components/ui/charts/chart-data-table";
import { RankedBarChartView } from "@/components/ui/charts/ranked-bar-chart";
import { barsOf, isCrowded, rankSeries } from "@/development-dataworkbench/domain/ranked-series";
import { tableRows } from "./series-table";

/** The highest and the lowest shown of many economies. PROPOSED (R-35). */
const EACH = 5;

export function BarWidgetBody({ widget }: { widget: WidgetModel }) {
  if (widget.content.kind !== "bar") return null;
  const { data, series } = widget.content;
  const many = series && series.length > 1 ? series : null;
  const label = widget.title || messages.widget.untitled;
  const ranked = many && isCrowded(many) ? rankSeries(many, EACH) : null;
  return (
    <div className="flex h-full min-h-48 flex-col gap-1">
      {ranked ? (
        <>
          <p className="shrink-0 text-xs text-ink-muted">
            {ranked.lowest.length > 0
              ? messages.charts.ranked(EACH, ranked.count, ranked.label)
              : messages.charts.rankedAll(ranked.count, ranked.label)}
          </p>
          <div className="min-h-0 flex-1">
            <RankedBarChartView
              highest={barsOf(ranked.highest, ranked.label)}
              lowest={barsOf(ranked.lowest, ranked.label)}
              valueLabel={messages.charts.valueLabel}
              ariaLabel={label}
            />
          </div>
        </>
      ) : (
        <div className="min-h-0 flex-1">
          <BarChartView data={data} valueLabel={messages.charts.valueLabel} ariaLabel={label} series={many ?? undefined} />
        </div>
      )}
      <ChartDataTable
        caption={messages.charts.tableCaption(label)}
        headers={[messages.charts.categoryHeader, ...(many ? many.map((s) => s.name) : [messages.charts.valueHeader])]}
        rows={tableRows(data, many)}
      />
    </div>
  );
}
