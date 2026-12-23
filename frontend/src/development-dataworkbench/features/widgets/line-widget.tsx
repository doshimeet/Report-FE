import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ChartDataTable } from "@/components/ui/charts/chart-data-table";
import { LineChartView } from "@/components/ui/charts/line-chart";
import { isCrowded, rankSeries } from "@/development-dataworkbench/domain/ranked-series";
import { tableRows } from "./series-table";

/** The highest and the lowest drawn of many economies: six lines, each with its own colour and shape. */
const EACH = 3;

// Line and area charts: one series over the rows' labels. Every chart has a data table (R-06).
export function LineWidgetBody({ widget }: { widget: WidgetModel }) {
  const { content } = widget;
  if (content.kind !== "line" && content.kind !== "area") return null;
  const label = widget.title || messages.widget.untitled;
  const many = content.series && content.series.length > 1 ? content.series : null;
  const ranked = many && isCrowded(many) ? rankSeries(many, EACH) : null;
  return (
    <div className="flex h-full min-h-48 flex-col gap-1">
      {ranked ? (
        <p className="shrink-0 text-xs text-ink-muted">{messages.charts.rankedLines(EACH, ranked.count, ranked.label)}</p>
      ) : null}
      <div className="min-h-0 flex-1">
        <LineChartView
          data={content.data}
          valueLabel={messages.charts.valueLabel}
          ariaLabel={label}
          filled={content.kind === "area"}
          series={ranked ? [...ranked.highest, ...ranked.lowest] : (many ?? undefined)}
        />
      </div>
      <ChartDataTable
        caption={messages.charts.tableCaption(label)}
        headers={[messages.charts.categoryHeader, ...(many ? many.map((s) => s.name) : [messages.charts.valueHeader])]}
        rows={tableRows(content.data, many)}
      />
    </div>
  );
}
