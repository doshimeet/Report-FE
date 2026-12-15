import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ChartDataTable } from "@/components/ui/charts/chart-data-table";
import { PieChartView } from "@/components/ui/charts/pie-chart";

export function PieWidgetBody({ widget }: { widget: WidgetModel }) {
  if (widget.content.kind !== "pie") return null;
  const { data } = widget.content;
  const label = widget.title || messages.widget.untitled;
  return (
    <div className="h-full min-h-48">
      <PieChartView data={data} ariaLabel={label} />
      <ChartDataTable
        caption={messages.charts.tableCaption(label)}
        headers={[messages.charts.categoryHeader, messages.charts.valueHeader]}
        rows={data.map((d) => [d.label, d.value])}
      />
    </div>
  );
}
