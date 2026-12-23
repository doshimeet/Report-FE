import { useMemo } from "react";

import { computeLayout, outputWidgets } from "@/development-dataworkbench/domain/layout";
import { getPageLayout } from "@/development-dataworkbench/domain/page-layout";
import { contentsOf } from "@/development-dataworkbench/domain/report-sections";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

import { useLive } from "./backend";

// The table of contents, read from the report as it is now, so it never goes out of date. A freeform canvas has
// no pages, so its entries have no page numbers.
export function ReportContents() {
  const widgets = useDraftStore((state) => state.widgets);
  const orientation = useDraftStore((state) => state.orientation);
  const presetId = useDraftStore((state) => state.pageLayoutId);
  const freeform = useViewStore((state) => state.layoutMode === "freeform");
  const pages = useLive((state) => state.report?.pages);
  const entries = useMemo(() => {
    const shown = outputWidgets(widgets);
    const layout = computeLayout(shown, "multi", { preset: getPageLayout(presetId), orientation });
    const pageOf = new Map(layout.pages.flatMap((page) => page.widgetIds.map((id) => [id, page.index + 1] as const)));
    const titles = new Map((pages ?? []).flatMap((page) => page.widgets.map((widget) => [widget.id, page.title] as const)));
    return contentsOf(shown, (id) => pageOf.get(id) ?? null, (id) => titles.get(id) ?? messages.reportSections.findings.title);
  }, [widgets, orientation, presetId, pages]);
  if (entries.length === 0) return <p className="text-sm text-ink-muted">{messages.reportSections.noContents}</p>;
  return (
    <ol className="flex flex-col gap-1.5">
      {entries.map((entry, at) => (
        <li key={at} className="flex items-baseline gap-3 text-base text-ink">
          <span className="min-w-0 break-words">{entry.title}</span>
          {freeform ? null : (
            <>
              <span aria-hidden className="min-w-6 flex-1 border-b border-dotted border-line-strong" />
              <span className="shrink-0 tabular-nums">
                <span className="sr-only">{messages.reportSections.onPage} </span>
                {entry.page}
              </span>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}
