import { useState } from "react";
import { cn } from "cn";

import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { ClaimValue } from "@/components/ui/claim-value";
import { claimProps } from "@/development-dataworkbench/live/claim-props";

import { useElementLook } from "./element-look";

/** Rows drawn at a time. PROPOSED (R-35). */
const ROWS = 100;

// A visible table of label and value rows. Each value cell goes through ClaimValue (R-01). The body
// scrolls inside the widget when the rows do not fit. A long table is drawn a part at a time, or thousands of
// rows would hold up the whole report (owner request 2026-12-24). A download has all of them.
export function TableWidgetBody({ widget }: { widget: WidgetModel }) {
  const [most, setMost] = useState(ROWS);
  const look = useElementLook();
  if (widget.content.type !== "datatable") return null;
  const rows = widget.content.data;
  const label = widget.title || messages.widget.untitled;
  return (
    <div className="h-full overflow-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{messages.charts.tableCaption(label)}</caption>
        <thead>
          <tr className="bg-tint text-start text-xs text-ink-muted">
            <th
              scope="col"
              data-part="label_title"
              className="rounded-s-xl py-2 ps-3 pe-3 text-start font-semibold"
            >
              {look.label_title || messages.charts.categoryHeader}
            </th>
            <th
              scope="col"
              data-part="value_title"
              className="rounded-e-xl py-2 pe-3 text-end font-semibold"
            >
              {look.value_title || messages.charts.valueHeader}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, most).map((row, index) => (
            <tr key={index} className={cn("border-b border-border last:border-0", look.stripes && "even:bg-tint")}>
              <th
                scope="row"
                className="py-1.5 ps-3 pe-3 text-start font-normal text-ink"
              >
                {row.label}
              </th>
              <td className="py-1.5 pe-3 text-end font-semibold tabular-nums text-ink-heading">
                <ClaimValue value={row.value} {...claimProps(row.mark, widget.id)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > most ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <p role="status" className="text-xs text-ink-muted tabular-nums">
            {messages.charts.rowsShown(most, rows.length)}
          </p>
          <Button type="button" variant="outline" size="xs" className="pointer-coarse:min-h-11" onClick={() => setMost(most + ROWS)}>
            {messages.charts.moreRows}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
