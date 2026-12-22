import { hasNoData, type WidgetKind } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition, type WidgetBodyProps } from "@/development-dataworkbench/registries/widget-registry";
import { StatisticsBody, StatisticsControls } from "@/development-dataworkbench/features/widgets/widget-statistics";
import { WidgetBoundary } from "@/product-viewer/WidgetBoundary";

const m = messages.widget;

const WITH_STATISTICS: ReadonlySet<WidgetKind> = new Set(["bar", "line", "area", "scatter", "datatable"]);

function Content(props: WidgetBodyProps & { query: string }) {
  const { query, ...body } = props;
  const { Body, label } = getWidgetDefinition(body.widget.content.kind);
  if (hasNoData(body.widget.content)) {
    return <p className="text-sm text-ink-muted">{m.noData(query.trim(), label.toLowerCase())}</p>;
  }
  // An API widget places its statistics itself, beside its chart styles (LiveWidget).
  if (!WITH_STATISTICS.has(body.widget.content.kind)) return <Body {...body} />;
  return (
    <div className="flex h-full flex-col gap-3">
      {body.bare ? null : <StatisticsControls widget={body.widget} />}
      <div className="min-h-0 flex-1">
        <StatisticsBody widget={body.widget}>
          <Body {...body} />
        </StatisticsBody>
      </div>
    </div>
  );
}

/** The content of a widget, the same on the canvas, in the larger view and in print: its type's body
 *  from the registry, or a line that says there is no data for the report's request. */
export function WidgetBody(props: WidgetBodyProps & { query: string }) {
  return (
    <WidgetBoundary resetKey={props.widget.content}>
      <Content {...props} />
    </WidgetBoundary>
  );
}
