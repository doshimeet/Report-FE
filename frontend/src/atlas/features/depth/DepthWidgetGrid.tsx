import { cn } from "cn";

import type { DepthWidget } from "@/atlas/domain/depth-widgets";
import { cardToneFor, type WidgetModel } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { getWidgetDefinition } from "@/atlas/registries/widget-registry";

function model(widget: DepthWidget): WidgetModel {
  return {
    id: `depth-${widget.id}`,
    position: { x: 0, y: 0 },
    size: widget.wide ? "full" : "half",
    title: widget.title,
    description: "",
    citation: "",
    content: widget.content,
    isSample: true,
    hidden: false,
  };
}

// The widgets of an In depth section, drawn read-only with the editor's widget bodies, in a grid
// that fills the section (two columns from 1024px; a wide widget takes both). The figures are
// sample data and say so under the grid (R-37). Presentational (R-27).
export function DepthWidgetGrid({ widgets, className }: { widgets: DepthWidget[]; className?: string }) {
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-3", className)}>
      <div className="grid min-h-0 flex-1 auto-rows-fr gap-5 lg:grid-cols-2">
        {widgets.map((widget) => {
          const data = model(widget);
          const { Body } = getWidgetDefinition(data.content.kind);
          return (
            <article
              key={widget.id}
              aria-label={widget.title}
              data-tone={cardToneFor(data.content.kind)}
              className={cn("widget-card flex min-h-0 flex-col gap-3 p-5", widget.wide && "lg:col-span-2")}
            >
              <h3 className="text-sm font-bold text-ink-heading">{widget.title}</h3>
              <div className="min-h-[12rem] min-w-0 flex-1">
                <Body widget={data} />
              </div>
            </article>
          );
        })}
      </div>
      <p className="flex items-center gap-2 text-xs text-ink-muted">
        <span className="rounded-full bg-neutral-bg px-2 py-0.5 font-semibold text-neutral">
          {messages.scorecard.sampleBadge}
        </span>
        {messages.depth.sampleNote}
      </p>
    </div>
  );
}
