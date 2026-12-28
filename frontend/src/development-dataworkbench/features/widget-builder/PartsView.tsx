import { cn } from "cn";

import type { IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import { indicatorsOf, type WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";

import { ElementView } from "./ElementView";
import { partName } from "./names";

// Presentational (R-27). The elements of a widget with their values, top to bottom. A widget that mixes
// indicators says above each element which one it shows. `fill` stretches the charts over the height given.
export function PartsView({ widget, data, fill = false }: { widget: Pick<WidgetStructure, "elements">; data: readonly IndicatorData[]; fill?: boolean }) {
  const mixes = indicatorsOf(widget).length > 1;
  return (
    <div className={cn("flex min-w-0 flex-col gap-3", fill && "h-full")}>
      {widget.elements.map(({ type: kind, indicator, topic }, at) => (
        <div key={`${at}-${kind}-${indicator}`} className={cn("flex min-w-0 flex-col gap-1.5", fill && !["text", "stat", "stats"].includes(kind) && "min-h-0 flex-1")}>
          {mixes && indicator ? <p className="text-xs font-semibold break-words text-ink-muted">{indicator}</p> : null}
          {topic ? <p className="text-xs break-words text-ink-muted">{partName({ type: kind, topic })}</p> : null}
          <ElementView type={kind} data={data.find((one) => one.indicator === indicator) ?? null} label={indicator ?? ""} fill={fill} />
        </div>
      ))}
    </div>
  );
}
