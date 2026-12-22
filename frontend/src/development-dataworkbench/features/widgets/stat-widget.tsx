import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ClaimValue } from "@/components/ui/claim-value";
import { useClaimProps } from "@/product-viewer/host";

// A key figure: one large number and its period. The number goes through ClaimValue (R-01) and the
// period is shown next to it (R-06).
export function StatWidgetBody({ widget }: { widget: WidgetModel }) {
  const claimProps = useClaimProps(widget.id);
  if (widget.content.kind !== "stat") return null;
  const figure = widget.content.data[0];
  if (!figure) return null;
  return (
    // Sized to the widget, not the screen: a narrow widget gets a smaller figure (owner request 2026-12-14).
    <div className="@container flex h-full min-w-0 flex-col justify-center gap-1">
      <p className="flex flex-wrap items-baseline text-2xl leading-none font-extrabold tracking-[-0.02em] text-ink-heading @[12rem]:text-[2rem]">
        <ClaimValue value={figure.value} {...claimProps(figure.mark)} />
        {figure.unit ? <span className="ms-1 text-[0.5em] font-bold text-ink-muted">{figure.unit}</span> : null}
      </p>
      <p className="text-xs break-words text-ink-muted">{widget.content.caption ?? messages.charts.statPeriod(figure.label)}</p>
    </div>
  );
}
