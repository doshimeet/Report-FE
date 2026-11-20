import type { WidgetModel } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { BarChartView } from "@/components/ui/charts/bar-chart";
import { ChartDataTable } from "@/components/ui/charts/chart-data-table";

export function BarWidgetBody({ widget }: { widget: WidgetModel }) {
  if (widget.content.kind !== "bar") return null;
  const { data } = widget.content;
  const label = widget.title || messages.widget.untitled;
  return (
    <div className="h-full min-h-48">
      <BarChartView
        data={data}
        valueLabel={messages.charts.valueLabel}
        ariaLabel={label}
      />
      <ChartDataTable
        caption={messages.charts.tableCaption(label)}
        headers={[messages.charts.categoryHeader, messages.charts.valueHeader]}
        rows={data.map((d) => [d.label, d.value])}
      />
    </div>
  );
}
