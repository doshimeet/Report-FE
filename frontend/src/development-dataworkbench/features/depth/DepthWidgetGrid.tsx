import { Check, Plus } from "lucide-react";
import { cn } from "cn";

import type { DepthWidget } from "@/development-dataworkbench/demo/depth-widgets";
import { cardToneFor, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";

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
// sample data and say so under the grid (R-37). Each card can be added to the report (`onAdd`); one
// that is in the report says so with a tick and the words, not colour alone (R-20). Presentational
// (R-27): what is added comes from the caller.
export function DepthWidgetGrid({
  widgets,
  className,
  added,
  onAdd,
}: {
  widgets: DepthWidget[];
  className?: string;
  added?: ReadonlySet<string>;
  onAdd?: (widget: DepthWidget) => void;
}) {
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-3", className)}>
      <div className="grid min-h-0 flex-1 auto-rows-fr gap-5 lg:grid-cols-2">
        {widgets.map((widget) => {
          const data = model(widget);
          const { Body } = getWidgetDefinition(data.content.type);
          return (
            <article
              key={widget.id}
              aria-label={widget.title}
              data-tone={cardToneFor(data.content.type)}
              className={cn("widget-card flex min-h-0 flex-col gap-3 p-5", widget.wide && "lg:col-span-2")}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="pt-1.5 text-sm font-bold text-ink-heading">{widget.title}</h3>
                {onAdd ? (
                  <AddButton
                    title={widget.title}
                    inReport={added?.has(widget.id) ?? false}
                    onAdd={() => onAdd(widget)}
                  />
                ) : null}
              </div>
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

// Once the widget is in the report the button stays focusable but does nothing (aria-disabled), so
// focus is not lost from under a keyboard user who has just pressed it.
function AddButton({ title, inReport, onAdd }: { title: string; inReport: boolean; onAdd: () => void }) {
  const m = messages.depth;
  return (
    <button
      type="button"
      aria-disabled={inReport || undefined}
      aria-label={inReport ? m.addedToReportLabel(title) : m.addToReportLabel(title)}
      onClick={inReport ? undefined : onAdd}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-button px-3 text-xs font-bold whitespace-nowrap transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
        inReport
          ? "cursor-default border border-navy/30 bg-card text-ink-heading"
          : "bg-navy text-white hover:bg-navy-2"
      )}
    >
      {inReport ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : <Plus aria-hidden className="size-3.5" />}
      {inReport ? m.addedToReport : m.addToReport}
    </button>
  );
}
