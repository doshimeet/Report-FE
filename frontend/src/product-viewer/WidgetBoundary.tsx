import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

const m = messages.widget;

// Each widget has its own error boundary (R-09): when its content cannot be drawn, only that card
// says so and offers Retry; the other widgets and the page carry on.
export class WidgetBoundary extends Component<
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
