import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

const m = messages.crash;

/** A message in place of a whole page, with what can be done about it. */
export function PageMessage({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <main role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-page px-6 text-center text-ink">
      <h1 className="text-2xl font-bold text-ink-heading">{title}</h1>
      <p className="max-w-md text-ink-muted">{body}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {children}
        {/* A link of the browser, not the router: the page is loaded afresh. */}
        <Button asChild variant="outline">
          <a href={ROUTES.home}>{m.home}</a>
        </Button>
      </div>
    </main>
  );
}

/**
 * Keeps a part of the app that cannot be drawn from taking the rest down (owner request 2026-12-23): the part says
 * so and offers another try. `page` is for a whole page. Another `resetKey` is another try, as when something else is
 * selected. A widget has a guard of its own (WidgetBody).
 */
export class CrashGuard extends Component<
  { children: ReactNode; page?: boolean; resetKey?: unknown },
  { failed: boolean; resetKey: unknown }
> {
  state = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: { resetKey?: unknown }, state: { failed: boolean; resetKey: unknown }) {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("A part of the app could not be drawn", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const again = () => this.setState({ failed: false });
    if (this.props.page) {
      return (
        <PageMessage title={m.title} body={m.body}>
          <Button type="button" onClick={again}>
            {m.retry}
          </Button>
          <Button type="button" variant="outline" onClick={() => window.location.reload()}>
            {m.reload}
          </Button>
        </PageMessage>
      );
    }
    return (
      <div role="alert" className="flex max-w-80 min-w-0 flex-col items-start gap-3 p-4 text-sm text-ink">
        <p className="flex items-start gap-2">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-error" />
          {m.part}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={again}>
          <RotateCcw aria-hidden />
          {m.retry}
        </Button>
      </div>
    );
  }
}
