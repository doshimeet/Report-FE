import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ChartDataTable } from "@/components/ui/charts/chart-data-table";
import { ScatterChartView } from "@/components/ui/charts/scatter-chart";

export function ScatterWidgetBody({ widget }: { widget: WidgetModel }) {
  if (widget.content.kind !== "scatter") return null;
  const { data } = widget.content;
  const label = widget.title || messages.widget.untitled;
  return (
    <div className="h-full min-h-48">
      <ScatterChartView
        data={data}
        xLabel={messages.charts.xLabel}
        yLabel={messages.charts.yLabel}
        ariaLabel={label}
      />
      <ChartDataTable
        caption={messages.charts.tableCaption(label)}
        headers={[
          messages.charts.pointHeader,
          messages.charts.xHeader,
          messages.charts.yHeader,
        ]}
        rows={data.map((d) => [d.label, d.x, d.y])}
      />
    </div>
  );
}
