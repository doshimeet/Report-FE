// Pure TypeScript: no React in the domain layer (R-28).
// Evidence behind a widget's badge. FIXTURE: until the backend returns real claims, the record is
// built from the widget's own fields, and every verdict is "verified" for a generated widget. It
// is not verifier output.

import type { WidgetModel } from "./widget";

export interface EvidenceRecord {
  widgetId: string;
  title: string;
  verdict: "verified";
  /** The headline value as displayed, and its unit. */
  value: string;
  unit: string;
  indicator: string;
  economy: string;
  period: string;
  source: string;
  retrievedAt: string;
  methodology: string;
  /** Link to the indicator's page at the source. */
  url: string;
  /** True while the record is a fixture (always, for now). */
  isFixture: boolean;
  /** Only for a calculated figure: the claims it was worked out from. */
  inputs?: string[];
}

// PROPOSED placeholder values for the fields the widget does not carry yet.
const FIXTURE_RETRIEVED_AT = "2026-11-20T09:00:00Z";
// FIXTURE link: the Data360 indicator page pattern. Not checked against a live record.
const FIXTURE_URL = "https://data360.worldbank.org/en/indicator/WB_WDI_NY_GDP_PCAP_PP_KD";
const FIXTURE_UNIT = "Sample units";

// The headline value of a widget: the largest data point, or none for a text widget.
function headline(widget: WidgetModel): string {
  const { content } = widget;
  if (content.type === "text" || content.type === "richtext") return "Not applicable (narrative)";
  if (content.type === "image") return "Not applicable (image)";
  // A widget the API made shows its own claims (see development-dataworkbench/live).
  if ("api" in content) return "";
  const points =
    content.type === "scatter"
      ? content.data.map((d) => ({ label: d.label, value: d.y }))
      : content.data;
  if (points.length === 0) return "No data";
  const top = points.reduce((a, b) => (b.value > a.value ? b : a));
  return `${new Intl.NumberFormat("en-US").format(top.value)} (${top.label}, highest)`;
}

export function buildEvidence(widget: WidgetModel): EvidenceRecord {
  return {
    widgetId: widget.id,
    title: widget.title,
    verdict: "verified",
    value: headline(widget),
    unit: FIXTURE_UNIT,
    indicator: widget.title,
    economy: "Not set (fixture)",
    period: "Not set (fixture)",
    source: widget.citation || "World Bank Data360",
    retrievedAt: FIXTURE_RETRIEVED_AT,
    methodology: "Displayed value matches the value of its claim under the stated policy (fixture).",
    url: FIXTURE_URL,
    isFixture: true,
  };
}
