// Cost of a report (pure). FIXTURE / PROPOSED: the rates are invented until the backend meters real
// spend (open question for the owner, R-39). Amounts are US dollars.

import type { WidgetKind } from "@/development-dataworkbench/domain/widget";

const TEXT_RATE_USD = 0.018;
const DATA_RATE_USD = 0.006;

export function widgetCostUsd(kind: WidgetKind): number {
  // An uploaded image is the person's own: nothing is generated or fetched for it.
  if (kind === "image") return 0;
  return kind === "text" ? TEXT_RATE_USD : DATA_RATE_USD;
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(amount);
}
