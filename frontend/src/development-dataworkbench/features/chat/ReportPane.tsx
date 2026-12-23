import { ArrowLeft, Pencil, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { computeLayout, outputWidgets } from "@/development-dataworkbench/domain/layout";
import { cardToneFor, isElement, widgetHeight, widgetWidth } from "@/development-dataworkbench/domain/widget";
import { WidgetBody } from "@/development-dataworkbench/features/editor/WidgetBody";
import { ElementShell } from "@/development-dataworkbench/features/widget-shell/ElementShell";
import { elementCaption } from "@/development-dataworkbench/features/widget-shell/element-caption";
import { WidgetShell } from "@/development-dataworkbench/features/widget-shell/WidgetShell";
import { openListed } from "@/development-dataworkbench/live/backend";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useGenerationStore } from "@/development-dataworkbench/state/generation-store";
import { useReportList } from "@/development-dataworkbench/state/reports-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";
import { Button } from "@/components/ui/button";
import { StaticChartsContext } from "@/components/ui/charts/static-charts";

import { useOpenWorkspace } from "./AnswerWidgets";
import { FIELD, FOCUS } from "./styles";

const r = messages.chatPage.report;
// The space round the pages, in the pane.
const MARGIN = 16;

// The report beside the chat (owner request 2026-12-12): the open report's pages as they will be
// output, read only and as wide as the pane. It reads the same stores as the canvas, so a widget added
// from the chat shows at once. Editing is in the workspace, one press away.
export function ReportPane({ onClose }: { onClose: () => void }) {
  const reports = useReportList();
  const widgets = useDraftStore((state) => state.widgets);
  const orientation = useDraftStore((state) => state.orientation);
  const stages = useGenerationStore((state) => state.stages);
  const query = useRequestStore((state) => state.fields.request);
  const reveal = useViewStore((state) => state.revealRequest);
  const openWorkspace = useOpenWorkspace();

  // Hidden widgets are not part of the report that goes out (R-11).
  const visible = useMemo(() => outputWidgets(widgets), [widgets]);
  const layout = useMemo(() => computeLayout(visible, "multi", { orientation }), [visible, orientation]);
  const byId = useMemo(() => new Map(visible.map((widget) => [widget.id, widget])), [visible]);

  const scroller = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth - 2 * MARGIN));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // View report brings the widget it was pressed for into view, in the pane only.
  const ready = width > 0;
  useEffect(() => {
    const pane = scroller.current;
    if (!ready || !reveal || !pane) return;
    const target = pane.querySelector(`[data-report-widget="${CSS.escape(reveal.id)}"]`);
    if (!target) return;
    const top = target.getBoundingClientRect().top - pane.getBoundingClientRect().top;
    pane.scrollTo({ top: pane.scrollTop + top - MARGIN });
  }, [ready, reveal]);

  const current = reports.find((report) => report.open) ?? reports[0];
  return (
    <section
      data-report-pane
      aria-label={r.label}
      className="m-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line-strong/40 bg-card lg:ms-0"
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <Button type="button" variant="ghost" size="sm" className={`lg:hidden ${FOCUS}`} onClick={onClose}>
          <ArrowLeft aria-hidden className="rtl:rotate-180" />
          {r.back}
        </Button>
        {reports.length > 1 ? (
          <select
            aria-label={r.picker}
            className={`${FIELD} h-9 min-w-32 flex-1 truncate font-semibold`}
            value={current?.id}
            onChange={(event) => void openListed(event.target.value)}
          >
            {reports.map((report) => (
              <option key={report.id} value={report.id}>
                {report.title}
              </option>
            ))}
          </select>
        ) : (
          <h2 className="min-w-32 flex-1 truncate text-sm font-bold text-ink-heading">{current?.title}</h2>
        )}
        <Button type="button" size="sm" className={`rounded-full font-bold ${FOCUS}`} onClick={openWorkspace}>
          <Pencil aria-hidden />
          {r.edit}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={r.close}
          title={r.close}
          className={`max-lg:hidden ${FOCUS}`}
          onClick={onClose}
        >
          <X aria-hidden />
        </Button>
      </header>
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto bg-page p-4">
        {visible.length === 0 ? <p className="py-8 text-center text-sm text-ink-muted">{r.empty}</p> : null}
        {ready && visible.length > 0 ? (
          <StaticChartsContext.Provider value={true}>
          {/* No fade-in: a widget that moves to another page as the texts get their height would fade in anew. */}
          <div className="flex flex-col gap-4 [&_article]:animate-none!">
            {layout.pages.map((page) => {
              const scale = width / page.size.width;
              const label = r.page(page.index + 1, layout.pages.length);
              return (
                <div key={page.index} role="group" aria-label={label} data-report-page>
                  <p aria-hidden className="mb-1 text-xs text-ink-muted">
                    {label}
                  </p>
                  <div
                    className="relative overflow-hidden rounded-md border border-border bg-card"
                    style={{ inlineSize: width, blockSize: page.size.height * scale }}
                  >
                    <div
                      dir="ltr"
                      className="absolute start-0 top-0 origin-top-left"
                      style={{ inlineSize: page.size.width, blockSize: page.size.height, transform: `scale(${scale})` }}
                    >
                      {page.widgetIds.map((id) => {
                        const widget = byId.get(id);
                        const position = layout.positions[id];
                        if (!widget || !position) return null;
                        return (
                          <div
                            key={id}
                            data-report-widget={id}
                            className="absolute"
                            style={{
                              left: position.x - page.origin.x,
                              top: position.y - page.origin.y,
                              width: widgetWidth(widget),
                              height: widgetHeight(widget),
                            }}
                          >
                            {isElement(widget.content.kind) ? (
                              <ElementShell
                                widget={widget}
                                selected={reveal?.id === id}
                                caption={elementCaption(widget)}
                                runStage={stages[id]}
                              >
                                <WidgetBody widget={widget} query={query} bare />
                              </ElementShell>
                            ) : (
                              <WidgetShell
                                widget={widget}
                                selected={reveal?.id === id}
                                runStage={stages[id]}
                                tone={cardToneFor(widget.content.kind)}
                              >
                                <WidgetBody widget={widget} query={query} />
                              </WidgetShell>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          </StaticChartsContext.Provider>
        ) : null}
      </div>
    </section>
  );
}
