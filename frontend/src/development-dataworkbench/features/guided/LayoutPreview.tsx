import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "cn";

import type { IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import { aroundFindings, type ReportSection } from "@/development-dataworkbench/domain/report-sections";
import type { PageArrangementId } from "@/development-dataworkbench/domain/page-layout";
import {
  STRUCTURE_HEIGHTS,
  STRUCTURE_HEIGHT_IDS,
  hasOwnSize,
  heightFollowsContent,
  placedSize,
  resized,
  structurePages,
  withoutOwnSize,
} from "@/development-dataworkbench/domain/structure-layout";
import { PAGE_WIDTH, WIDGET_GAP, WIDGET_SIZES, WIDGET_WIDTH, type WidgetSize } from "@/development-dataworkbench/domain/widget";
import { indicatorsOf, kindsOf, type WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";
import { PartsView } from "@/development-dataworkbench/features/widget-builder/PartsView";
import { structureName } from "@/development-dataworkbench/features/widget-builder/names";
import { sectionTitle } from "@/development-dataworkbench/features/sections/SectionChooser";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import { Segments } from "./Segments";

const g = messages.guidedFlow;
const p = g.preview;
const o = g.ownSize;

const heightIdOf = (height: number) => STRUCTURE_HEIGHT_IDS.find((id) => STRUCTURE_HEIGHTS[id] === height) ?? null;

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

/** How long the lines of a section that is not written yet are drawn, in percent. */
const LINES = [100, 96, 62];

/** The sections before or after the widgets: their titles, over lines where the text will be. */
function SectionsPage({ label, sections }: { label: string; sections: readonly ReportSection[] }) {
  return (
    <li className="min-w-0">
      <p className="mb-1.5 text-xs text-ink-muted">{label}</p>
      <Scaled>
        <ol className="flex flex-col gap-8">
          {sections.map((section) => (
            <li key={section.id} data-preview-section={section.id}>
              <p className="text-2xl font-bold break-words text-ink-heading">{sectionTitle(section)}</p>
              <span aria-hidden className="mt-4 flex flex-col gap-2.5">
                {LINES.map((width) => (
                  <span key={width} className="h-3 rounded-sm bg-surface-2" style={{ width: `${width}%` }} />
                ))}
              </span>
            </li>
          ))}
        </ol>
      </Scaled>
    </li>
  );
}

// Presentational (R-27). The report's pages with its own widgets in them, in the layout chosen (owner request
// 2026-12-20), so the person sees what is built before it is. Each widget is a button over its picture: pressed,
// its width and height are set in the bar above the pages, for it alone or for all (owner request 2026-12-22).
export function LayoutPreview({
  widgets,
  onWidgets,
  sections = [],
  data,
  layout,
  freeform,
  summary,
}: {
  widgets: readonly WidgetStructure[];
  /** Left out: the sizes cannot be changed. */
  onWidgets?: (widgets: WidgetStructure[]) => void;
  /** The sections of the report around its widgets. */
  sections?: readonly ReportSection[];
  data: readonly IndicatorData[];
  layout: PageArrangementId;
  freeform: boolean;
  /** "2 widgets on 1 page" */
  summary: string;
}) {
  const shared = { layout, freeform };
  const pages = structurePages(widgets, shared);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const bar = useRef<HTMLDivElement>(null);
  const selected = widgets.find((widget) => widget.id === selectedId) ?? null;
  const own = widgets.filter(hasOwnSize).length;
  const nameOf = (widget: WidgetStructure) => widget.title.trim() || indicatorsOf(widget).join(", ") || structureName({ title: "", elements: kindsOf(widget) });

  /** Two widgets can have the same name, so each has its number as well. */
  const numbered = (widget: WidgetStructure) => o.name(widgets.findIndex(({ id }) => id === widget.id) + 1, nameOf(widget));

  const select = (id: string) => {
    setSelectedId(id === selectedId ? null : id);
    // To the controls, from the keyboard and the pointer alike.
    if (id !== selectedId) requestAnimationFrame(() => bar.current?.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true }));
  };
  const close = () => {
    if (selectedId) document.getElementById(`guided-size-${selectedId}`)?.focus({ preventScroll: true });
    setSelectedId(null);
  };
  const resize = (change: { size?: WidgetSize; height?: number }) => {
    if (!selected || !onWidgets) return;
    const next = resized(selected, change, shared);
    onWidgets(widgets.map((widget) => (widget.id === selected.id ? next : widget)));
    const { size, height } = placedSize(next, shared);
    const named = heightIdOf(height);
    setAnnouncement(o.announce(numbered(selected), g.widgetSizes[size].title, named && !heightFollowsContent(next) ? o.heights[named] : null));
  };
  const applyToAll = () => {
    if (!selected || !onWidgets) return;
    const { size, height } = placedSize(selected, shared);
    const fits = heightFollowsContent(selected);
    onWidgets(widgets.map((widget) => (widget.id === selected.id ? widget : resized(widget, fits ? { size } : { size, height }, shared))));
  };
  const { before, after } = aroundFindings(sections);
  const placed = selected ? placedSize(selected, shared) : null;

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
      {onWidgets ? (
        // It stays in sight while the pages scroll under it.
        <div className="sticky -top-6 z-10 mb-3 rounded-lg border border-line bg-card px-4 py-3 sm:-top-8">
          {selected && placed ? (
            <div
              ref={bar}
              role="group"
              aria-label={o.region}
              onKeyDown={(event) => event.key === "Escape" && close()}
              className="flex flex-col gap-3"
            >
              <div className="flex min-w-0 items-center justify-between gap-3">
                <p className="min-w-0 truncate text-sm font-semibold text-ink-heading">{numbered(selected)}</p>
                <Button type="button" size="sm" variant="ghost" className="shrink-0 pointer-coarse:min-h-11" onClick={close}>
                  {o.done}
                </Button>
              </div>
              <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                <Segments
                  legend={o.width}
                  name="guided-own-width"
                  options={WIDGET_SIZES.map((id) => ({ id, label: g.widgetSizes[id].title, spoken: `. ${g.widgetSizes[id].meta}` }))}
                  value={placed.size}
                  onChange={(size) => resize({ size })}
                />
                {heightFollowsContent(selected) ? (
                  <p className="flex min-h-9 items-center text-[0.8125rem] text-ink-muted">{o.heightFits}</p>
                ) : (
                  <Segments
                    legend={o.height}
                    name="guided-own-height"
                    options={STRUCTURE_HEIGHT_IDS.map((id) => ({ id, label: o.heights[id] }))}
                    value={heightIdOf(placed.height)}
                    onChange={(id) => resize({ height: STRUCTURE_HEIGHTS[id] })}
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  {widgets.length > 1 ? (
                    <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={applyToAll}>
                      {o.applyAll}
                    </Button>
                  ) : null}
                  {hasOwnSize(selected) ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="pointer-coarse:min-h-11"
                      onClick={() => {
                        onWidgets(widgets.map((widget) => (widget.id === selected.id ? withoutOwnSize(widget) : widget)));
                        bar.current?.querySelector<HTMLInputElement>("input")?.focus();
                      }}
                    >
                      {o.reset}
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p className="text-[0.8125rem] text-ink-muted">
                {o.hint} {own > 0 ? o.count(own) : null}
              </p>
              {own > 0 ? (
                <Button type="button" size="sm" variant="ghost" className="pointer-coarse:min-h-11" onClick={() => onWidgets(widgets.map(withoutOwnSize))}>
                  {o.resetAll}
                </Button>
              ) : null}
            </div>
          )}
          <p role="status" className="sr-only">
            {announcement}
          </p>
        </div>
      ) : null}
      <ol className="flex flex-col gap-5 rounded-lg bg-surface-2/60 p-3 sm:p-6">
        {before.length > 0 ? <SectionsPage label={messages.reportSections.preview.before} sections={before} /> : null}
        {pages.map((page, at) => (
          <li key={at} className="min-w-0">
            {pages.length === 1 && before.length + after.length === 0 ? null : <p className="mb-1.5 text-xs text-ink-muted">{p.page(at + 1)}</p>}
            {onWidgets ? null : <p className="sr-only">{page.map(nameOf).join("; ")}</p>}
            <Scaled>
              <div className="flex flex-wrap items-start" style={{ gap: WIDGET_GAP }}>
                {page.map((widget) => {
                  // One element is drawn alone, with no card and no title, as on the canvas.
                  const alone = widget.elements.length === 1;
                  const { size, height } = placedSize(widget, shared);
                  return (
                    <div key={widget.id} data-preview-widget={size} className="relative min-w-0" style={{ width: WIDGET_WIDTH[size], height }}>
                      <div inert className={cn("flex h-full min-w-0 flex-col gap-3 overflow-hidden", !alone && "rounded-md border border-line bg-card p-4")}>
                        {alone ? null : <p className="shrink-0 text-base font-semibold break-words text-ink-heading">{nameOf(widget)}</p>}
                        <div className="min-h-0 flex-1">
                          <PartsView widget={widget} data={data} fill />
                        </div>
                      </div>
                      {onWidgets ? (
                        <button
                          type="button"
                          id={`guided-size-${widget.id}`}
                          aria-pressed={widget.id === selectedId}
                          aria-label={o.label(numbered(widget))}
                          onClick={() => select(widget.id)}
                          className={cn(
                            "absolute inset-0 cursor-pointer rounded-md outline-offset-2 hover:bg-chosen/5 hover:outline-2 hover:outline-line-strong hover:outline-solid",
                            "focus-visible:outline-4 focus-visible:outline-ring focus-visible:outline-solid",
                            widget.id === selectedId && "outline-4 outline-chosen outline-solid hover:outline-4 hover:outline-chosen"
                          )}
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </Scaled>
          </li>
        ))}
        {after.length > 0 ? <SectionsPage label={messages.reportSections.preview.after} sections={after} /> : null}
      </ol>
    </section>
  );
}
