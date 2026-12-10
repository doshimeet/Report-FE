import type { WidgetModel } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { ClaimValue } from "@/components/ui/claim-value";

// A key figure: one large number and its period. The number goes through ClaimValue (R-01) and the
// period is shown next to it (R-06).
export function StatWidgetBody({ widget }: { widget: WidgetModel }) {
  if (widget.content.kind !== "stat") return null;
  const figure = widget.content.data[0];
  if (!figure) {
    return <p className="text-sm text-ink-muted">{messages.charts.statEmpty}</p>;
  }
  return (
    <div className="flex h-full flex-col justify-center gap-1">
      <p className="text-[2.5rem] leading-none font-extrabold tracking-[-0.02em] text-ink-heading">
        <ClaimValue value={figure.value} />
      </p>
      <p className="text-xs text-ink-muted">{messages.charts.statPeriod(figure.label)}</p>
    </div>
  );
}
