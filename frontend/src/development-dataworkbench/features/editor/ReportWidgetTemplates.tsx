import { useMemo } from "react";

import { WidgetTemplates } from "@/development-dataworkbench/features/widget-builder/WidgetTemplates";
import type { WidgetDraft } from "@/development-dataworkbench/features/widget-builder/WidgetBuilder";
import { indicatorsOfReport, useLive } from "@/development-dataworkbench/live/backend";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

/** The widget templates, with the indicators of the report on the canvas. */
export function ReportWidgetTemplates(props: { locked: boolean; onAdd: (widget: WidgetDraft) => void; onBlankPage: () => void }) {
  const report = useLive((state) => state.report);
  const typed = useRequestStore((state) => state.fields.indicators);
  const indicators = useMemo(() => [...indicatorsOfReport(report, typed).keys()], [report, typed]);
  return <WidgetTemplates {...props} indicators={indicators} hasReport={report?.status === "draft"} />;
}
