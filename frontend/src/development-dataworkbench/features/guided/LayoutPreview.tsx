import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "cn";

import type { IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import { arrangementCount, arrangementHeight, getArrangement, type PageArrangementId } from "@/development-dataworkbench/domain/page-layout";
import { PAGE_WIDTH, WIDGET_GAP, WIDGET_WIDTH } from "@/development-dataworkbench/domain/widget";
import { indicatorsOf, kindsOf, structureHeight, type WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";
import { PartsView } from "@/development-dataworkbench/features/widget-builder/PartsView";
import { structureName } from "@/development-dataworkbench/features/widget-builder/names";
import { messages } from "@/development-dataworkbench/platform/messages";

const p = messages.guidedFlow.preview;

/** The room around the widgets of a page, in canvas units. */
const MARGIN = 32;
const FULL = PAGE_WIDTH + 2 * MARGIN;

/** Draws a page at its real size and shrinks it to the room there is, so it looks as it will. */
function Scaled({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ scale: 0, height: 0 });
  useEffect(() => {
    const read = () => {
      if (!box.current || !page.current) return;
      const scale = box.current.clientWidth / FULL;
      const height = page.current.offsetHeight * scale;
      setSize((now) => (now.scale === scale && now.height === height ? now : { scale, height }));
    };
    const observer = new ResizeObserver(read);
    if (box.current) observer.observe(box.current);
    if (page.current) observer.observe(page.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-[4px] bg-card shadow-[0_1px_2px_rgb(15_35_60/0.08),0_8px_24px_rgb(15_35_60/0.08)]" style={{ height: size.height || undefined }}>
      <div ref={page} className="absolute start-0 top-0" style={{ width: FULL, padding: MARGIN, transformOrigin: "top left", transform: `scale(${size.scale})` }}>
        {children}
      </div>
    </div>
  );
}

// Presentational (R-27). The report's pages with its own widgets in them, in the layout chosen (owner request
// 2026-12-20), so the person sees what is built before it is. A picture of the pages: nothing in it can be
// pressed, and what each page holds is said in words beside it.
export function LayoutPreview({
  widgets,
  data,
  layout,
  freeform,
  summary,
}: {
  widgets: readonly WidgetStructure[];
  data: readonly IndicatorData[];
  layout: PageArrangementId;
  freeform: boolean;
  /** "2 widgets on 1 page" */
  summary: string;
}) {
  const arrangement = getArrangement(layout);
  const size = freeform ? "half" : arrangement.size;
  const perPage = freeform ? Math.max(1, widgets.length) : arrangementCount(arrangement);
  const pages = Array.from({ length: Math.ceil(widgets.length / perPage) }, (_, at) => widgets.slice(at * perPage, (at + 1) * perPage));
  const heightOf = (widget: WidgetStructure) =>
    freeform || widget.elements.length === 1 ? structureHeight(kindsOf(widget)) : arrangementHeight(arrangement);
  const nameOf = (widget: WidgetStructure) => widget.title.trim() || indicatorsOf(widget).join(", ") || structureName({ title: "", elements: kindsOf(widget) });
  return (
    <section aria-labelledby="guided-preview" className="min-w-0">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="guided-preview" className="text-base font-semibold text-ink-heading">
          {p.title}
        </h2>
        <p role="status" className="text-[0.8125rem] text-ink-muted tabular-nums">
          {summary}
        </p>
      </div>
      <ol className="flex flex-col gap-5 rounded-lg bg-surface-2/60 p-3 sm:p-6">
        {pages.map((page, at) => (
          <li key={at} className="min-w-0">
            {pages.length === 1 ? null : <p className="mb-1.5 text-xs text-ink-muted">{p.page(at + 1)}</p>}
            <p className="sr-only">{page.map(nameOf).join("; ")}</p>
            <div inert>
              <Scaled>
                <div className="flex flex-wrap items-start" style={{ gap: WIDGET_GAP }}>
                  {page.map((widget) => {
                    // One element is drawn alone, with no card and no title, as on the canvas.
                    const alone = widget.elements.length === 1;
                    return (
                      <div
                        key={widget.id}
                        className={cn("flex min-w-0 flex-col gap-3 overflow-hidden", !alone && "rounded-md border border-line bg-card p-4")}
                        style={{ width: WIDGET_WIDTH[size], height: heightOf(widget) }}
                      >
                        {alone ? null : <p className="shrink-0 text-base font-semibold break-words text-ink-heading">{nameOf(widget)}</p>}
                        <div className="min-h-0 flex-1">
                          <PartsView widget={widget} data={data} fill />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Scaled>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
