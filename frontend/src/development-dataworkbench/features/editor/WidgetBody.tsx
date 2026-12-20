import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { hasNoData, type WidgetKind } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition, type WidgetBodyProps } from "@/development-dataworkbench/registries/widget-registry";
import { StatisticsBody, StatisticsControls } from "@/development-dataworkbench/features/widgets/widget-statistics";
import { Button } from "@/components/ui/button";

const m = messages.widget;

const WITH_STATISTICS: ReadonlySet<WidgetKind> = new Set(["bar", "line", "area", "scatter", "datatable"]);

// Each widget has its own error boundary (R-09): when its content cannot be drawn, only that card
// says so and offers Retry; the other widgets and the page carry on.
class WidgetErrorBoundary extends Component<
  { resetKey: unknown; children: ReactNode },
  { failed: boolean; resetKey: unknown }
> {
  state = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  // New content is tried at once, without a press of Retry.
  static getDerivedStateFromProps(
    props: { resetKey: unknown },
    state: { failed: boolean; resetKey: unknown }
  ) {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Widget content could not be drawn", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex h-full flex-col items-start justify-center gap-3 text-sm text-ink">
        <p className="flex items-start gap-2">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-error" />
          {m.crashed}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="nodrag"
          onClick={(event) => {
            event.stopPropagation();
            this.setState({ failed: false });
          }}
        >
          <RotateCcw aria-hidden />
          {m.crashedRetry}
        </Button>
      </div>
    );
  }
}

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
    <WidgetErrorBoundary resetKey={props.widget.content}>
      <Content {...props} />
    </WidgetErrorBoundary>
  );
}
