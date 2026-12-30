import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ClaimValue } from "@/components/ui/claim-value";
import { cn } from "cn";
import { claimProps } from "@/development-dataworkbench/live/claim-props";

import { useElementLook } from "./element-look";

const SIZES = {
  normal: "text-2xl @[12rem]:text-[2rem]",
  small: "text-lg @[12rem]:text-2xl",
  large: "text-[2rem] @[12rem]:text-5xl",
};
export const FIGURE_COLOR = { normal: "text-ink-heading", muted: "text-ink-muted", primary: "text-primary", navy: "text-navy" };

// A key figure: one large number and its period. The number goes through ClaimValue (R-01) and the
// period is shown next to it (R-06).
export function StatWidgetBody({ widget }: { widget: WidgetModel }) {
  const look = useElementLook();
  if (widget.content.type !== "stat") return null;
  const figure = widget.content.data[0];
  if (!figure) return null;
  return (
    // Sized to the widget, not the screen: a narrow widget gets a smaller figure (owner request 2026-12-14).
    <div className="@container flex h-full min-w-0 flex-col justify-center gap-1">
      <p className={cn("flex flex-wrap items-baseline leading-none font-extrabold tracking-[-0.02em]", SIZES[look.size ?? "normal"], FIGURE_COLOR[look.color ?? "normal"])}>
        <ClaimValue value={figure.value} {...claimProps(figure.mark, widget.id)} />
        {figure.unit && look.unit !== false ? <span className="ms-1 text-[0.5em] font-bold text-ink-muted">{figure.unit}</span> : null}
      </p>
      <p data-part="caption" className="text-xs break-words text-ink-muted">{widget.content.caption ?? messages.charts.statPeriod(figure.label)}</p>
    </div>
  );
}
