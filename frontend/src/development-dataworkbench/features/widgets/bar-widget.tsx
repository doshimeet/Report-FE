import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { BarChartView } from "@/components/ui/charts/bar-chart";
import { ChartDataTable } from "@/components/ui/charts/chart-data-table";
import { tableRows } from "./series-table";

export function BarWidgetBody({ widget }: { widget: WidgetModel }) {
  if (widget.content.kind !== "bar") return null;
  const { data, series } = widget.content;
  const many = series && series.length > 1 ? series : null;
  const label = widget.title || messages.widget.untitled;
  return (
    <div className="h-full min-h-48">
      <BarChartView
        data={data}
        valueLabel={messages.charts.valueLabel}
        ariaLabel={label}
        series={many ?? undefined}
      />
      <ChartDataTable
        caption={messages.charts.tableCaption(label)}
        headers={[messages.charts.categoryHeader, ...(many ? many.map((s) => s.name) : [messages.charts.valueHeader])]}
        rows={tableRows(data, many)}
      />
    </div>
  );
}
