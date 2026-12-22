import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ClaimValue } from "@/components/ui/claim-value";
import { useClaimProps } from "@/product-viewer/host";

// A visible table of label and value rows. Each value cell goes through ClaimValue (R-01). The body
// scrolls inside the widget when the rows do not fit.
export function TableWidgetBody({ widget }: { widget: WidgetModel }) {
  const claimProps = useClaimProps(widget.id);
  if (widget.content.kind !== "datatable") return null;
  const label = widget.title || messages.widget.untitled;
  return (
    <div className="h-full overflow-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{messages.charts.tableCaption(label)}</caption>
        <thead>
          <tr className="bg-tint text-start text-xs text-ink-muted">
            <th
              scope="col"
              className="rounded-s-xl py-2 ps-3 pe-3 text-start font-semibold"
            >
              {messages.charts.categoryHeader}
            </th>
            <th
              scope="col"
              className="rounded-e-xl py-2 pe-3 text-end font-semibold"
            >
              {messages.charts.valueHeader}
            </th>
          </tr>
        </thead>
        <tbody>
          {widget.content.data.map((row, index) => (
            <tr key={index} className="border-b border-border last:border-0">
              <th
                scope="row"
                className="py-1.5 ps-3 pe-3 text-start font-normal text-ink"
              >
                {row.label}
              </th>
              <td className="py-1.5 pe-3 text-end font-semibold tabular-nums text-ink-heading">
                <ClaimValue value={row.value} {...claimProps(row.mark)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
