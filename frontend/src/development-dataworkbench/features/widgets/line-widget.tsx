import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ChartDataTable } from "@/components/ui/charts/chart-data-table";
import { LineChartView } from "@/components/ui/charts/line-chart";
import { tableRows } from "./series-table";

// Line and area charts: one series over the rows' labels. Every chart has a data table (R-06).
export function LineWidgetBody({ widget }: { widget: WidgetModel }) {
  const { content } = widget;
  if (content.kind !== "line" && content.kind !== "area") return null;
  const label = widget.title || messages.widget.untitled;
  const many = content.series && content.series.length > 1 ? content.series : null;
  return (
    <div className="h-full min-h-48">
      <LineChartView
        data={content.data}
        valueLabel={messages.charts.valueLabel}
        ariaLabel={label}
        filled={content.kind === "area"}
        series={many ?? undefined}
      />
      <ChartDataTable
        caption={messages.charts.tableCaption(label)}
        headers={[messages.charts.categoryHeader, ...(many ? many.map((s) => s.name) : [messages.charts.valueHeader])]}
        rows={tableRows(content.data, many)}
      />
    </div>
  );
}
