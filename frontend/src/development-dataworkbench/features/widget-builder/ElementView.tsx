import { useMemo } from "react";
import { cn } from "cn";

import { contentOf, type IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import type { ElementKind } from "@/development-dataworkbench/domain/widget-structure";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";
import { StaticChartsContext } from "@/components/ui/charts/static-charts";

import { ElementShape } from "./ElementShape";

const e = messages.widgetBuilder.element;

// The room each visual gets. A key figure takes what it needs.
const HEIGHT: Partial<Record<ElementKind, string>> = {
  bar: "h-56",
  line: "h-56",
  area: "h-56",
  scatter: "h-56",
  pie: "h-56",
  datatable: "max-h-56 overflow-y-auto",
  map: "h-64",
};

// Presentational (R-27). One element with the values that came from the source, drawn as the report draws
// it (owner request 2026-12-20). What has no values yet is drawn in its real form with nothing in it, and
// never with a made-up one (R-09): a text is written only with the report, and values can be on their way
// or out of reach.
export function ElementView({
  type: kind,
  data,
  label,
  fill = false,
}: {
  type: ElementKind;
  data: IndicatorData | null;
  label: string;
  /** Takes the height there is, in place of its own. */
  fill?: boolean;
}) {
  const values = data?.status === "ready" ? data.values : null;
  const widget = useMemo((): WidgetModel | null => {
    const content = values && contentOf(kind, values);
    return content && { id: "preview", title: label, description: "", citation: "", size: "full", position: { x: 0, y: 0 }, content, isSample: false, hidden: false };
  }, [kind, values, label]);
  if (!widget) {
    // Its form alone. Where the page shows it, one line says when the values come.
    const shape = <ElementShape type={kind} busy={data?.status === "loading" && kind !== "text"} className={fill ? "min-h-0 flex-1" : "h-40"} />;
    if (!values || kind === "text" || kind === "image") return shape;
    return (
      <div className={cn("flex min-w-0 flex-col gap-2", fill && "min-h-0 flex-1")}>
        {shape}
        <p className="text-center text-xs leading-5 text-ink-muted">{e.none}</p>
      </div>
    );
  }
  const { Body } = getWidgetDefinition(widget.content.type);
  return (
    <StaticChartsContext.Provider value={true}>
      <div className={cn("min-w-0", fill && HEIGHT[kind] ? "min-h-0 flex-1 overflow-hidden" : HEIGHT[kind])}>
        <Body widget={widget} />
      </div>
    </StaticChartsContext.Provider>
  );
}
