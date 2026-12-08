import type { WidgetModel } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { ChartDataTable } from "@/components/ui/charts/chart-data-table";
import { LineChartView } from "@/components/ui/charts/line-chart";

// Line and area charts: one series over the rows' labels. Every chart has a data table (R-06).
export function LineWidgetBody({ widget }: { widget: WidgetModel }) {
  const { content } = widget;
  if (content.kind !== "line" && content.kind !== "area") return null;
  const label = widget.title || messages.widget.untitled;
  return (
    <div className="h-full min-h-48">
      <LineChartView
        data={content.data}
        valueLabel={messages.charts.valueLabel}
        ariaLabel={label}
        filled={content.kind === "area"}
      />
      <ChartDataTable
        caption={messages.charts.tableCaption(label)}
        headers={[messages.charts.categoryHeader, messages.charts.valueHeader]}
        rows={content.data.map((d) => [d.label, d.value])}
      />
    </div>
  );
}
