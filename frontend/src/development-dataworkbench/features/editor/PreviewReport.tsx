import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { cn } from "cn";

import { StaticChartsContext } from "@/components/ui/charts/static-charts";
import { messages } from "@/development-dataworkbench/platform/messages";

import { reportSheets, type ReportSheets } from "./PrintReport";

const m = messages.preview;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";
const STEP = `grid size-7 place-items-center rounded-button text-ink-muted hover:bg-tint hover:text-ink-heading aria-disabled:opacity-40 aria-disabled:hover:bg-transparent pointer-coarse:size-11 ${FOCUS}`;
const THUMB_WIDTH = 152;
const [MIN_ZOOM, MAX_ZOOM] = [0.25, 2];

/** A page at a part of its size. `[data-print-report]` gives it the look of the download: light, with no ticks. */
function Sheet({ size, scale, look, className, children }: { size: { width: number; height: number }; scale: number; look?: string; className?: string; children: ReactNode }) {
  return (
    <div data-print-report style={{ inlineSize: size.width * scale, blockSize: size.height * scale }} className={cn("shrink-0 overflow-hidden bg-card", className)}>
      <div data-look={look} style={{ inlineSize: size.width, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        {children}
      </div>
    </div>
  );
}

/** A small page, drawn once it comes near the list: a long report has many charts. */
function Thumb({ children, ...sheet }: Omit<Parameters<typeof Sheet>[0], "scale">) {
  const ref = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!ref.current || near) return;
    const watch = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), { rootMargin: "400px" });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [near]);
  return (
    <span ref={ref} aria-hidden inert className="block">
      <Sheet {...sheet} scale={THUMB_WIDTH / sheet.size.width}>
        {near ? children : null}
      </Sheet>
    </span>
  );
}

// The report as the download has it (owner request 2026-12-29): the same pages, from the same components, with the
// cover and the contents, and without the ticks, the buttons and the hidden widgets. The pages are on the left, the
// one chosen is large on the desk. Escape or Back to editing closes it.
export function PreviewReport({ onClose, look, ...report }: ReportSheets & { look?: string; onClose: () => void }) {
  const { doc, widgets, layout, renderWidget, emptyMessage } = report;
  const sheets = useMemo(() => reportSheets({ doc, widgets, layout, renderWidget, emptyMessage }), [doc, widgets, layout, renderWidget, emptyMessage]);
  const [at, setAt] = useState(0);
  const [zoom, setZoom] = useState<number | null>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const desk = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const current = Math.min(at, sheets.length - 1);
  const size = doc.pageSize;

  useEffect(() => back.current?.focus(), []);
  useEffect(() => {
    if (!desk.current) return;
    const watch = new ResizeObserver(([entry]) => entry && setRoom({ width: entry.contentRect.width, height: entry.contentRect.height }));
    watch.observe(desk.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A menu or a panel open over the preview closes first.
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("[role=menu], [role=dialog]")) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const clamp = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
  const wide = clamp(Math.min(1, (room.width - 64) / size.width));
  const scale = zoom ?? wide;
  const show = (next: number) => {
    if (next < 0 || next >= sheets.length) return;
    setAt(next);
    desk.current?.scrollTo({ top: 0 });
  };
  const step = (change: number) => setZoom(clamp(Math.round((scale + change) * 10) / 10));

  return (
    <StaticChartsContext.Provider value={true}>
      <section aria-label={m.title} className="absolute inset-x-0 top-12 bottom-0 z-20 flex bg-[var(--canvas-pane)]">
        <nav aria-label={m.pagesLabel} className="hidden w-56 shrink-0 flex-col overflow-y-auto border-e border-line bg-card md:flex">
          <h2 className="px-5 pt-4 text-[0.9375rem] font-bold text-ink-heading">{m.title}</h2>
          <p className="px-5 text-xs text-ink-muted">{m.pages(sheets.length)}</p>
          <ol className="grid justify-items-center gap-4 px-4 py-4">
            {sheets.map(({ id, label, node }, index) => (
              <li key={id} className="group relative grid justify-items-center gap-1.5 text-xs">
                <span className={cn("block outline-solid", index === current ? "outline-3 outline-offset-2 outline-primary" : "outline-1 outline-[var(--paper-line)] group-hover:outline-primary")}>
                  <Thumb size={size} look={look}>
                    {node}
                  </Thumb>
                </span>
                <span aria-hidden className={index === current ? "font-bold text-primary" : "text-ink-muted"}>
                  {label}
                </span>
                {/* Over the small page, not around it: the page holds buttons of its own. */}
                <button
                  type="button"
                  aria-label={label}
                  aria-current={index === current ? "page" : undefined}
                  onClick={() => show(index)}
                  className={cn("absolute -inset-1 cursor-pointer rounded-button", FOCUS)}
                />
              </li>
            ))}
          </ol>
        </nav>

        <div className="relative min-w-0 flex-1">
          <div ref={desk} role="region" aria-label={sheets[current].label} tabIndex={0} className={cn("absolute inset-0 overflow-auto", FOCUS, "focus-visible:-outline-offset-2")}>
            <div className="flex min-h-full w-max min-w-full justify-center px-8 pt-6 pb-24">
              {room.width > 0 ? (
                <Sheet key={sheets[current].id} size={size} scale={scale} look={look} className="self-start shadow-[0_1px_2px_rgb(0_32_60/0.14),0_10px_28px_-8px_rgb(0_32_60/0.28)]">
                  {sheets[current].node}
                </Sheet>
              ) : null}
            </div>
          </div>

          <div
            role="group"
            aria-label={m.controls}
            className="absolute bottom-5 left-1/2 flex w-max max-w-[95%] -translate-x-1/2 items-center gap-2 rounded-md border border-border bg-card px-2 py-1.5 text-xs shadow-[0_8px_30px_rgb(15,23,42,0.12)]"
          >
            <button
              ref={back}
              type="button"
              onClick={onClose}
              className={cn("rounded-button bg-primary px-3.5 py-1.5 font-medium whitespace-nowrap text-primary-foreground hover:bg-primary-hover pointer-coarse:min-h-11", FOCUS)}
            >
              {m.back}
            </button>
            <div className="flex items-center">
              <button type="button" aria-label={m.previous} title={m.previous} aria-disabled={current === 0} onClick={() => show(current - 1)} className={STEP}>
                <ChevronLeft aria-hidden className="size-4" />
              </button>
              <span aria-live="polite" className="px-1 font-semibold whitespace-nowrap text-ink-muted tabular-nums">
                {m.position(current + 1, sheets.length)}
              </span>
              <button type="button" aria-label={m.next} title={m.next} aria-disabled={current === sheets.length - 1} onClick={() => show(current + 1)} className={STEP}>
                <ChevronRight aria-hidden className="size-4" />
              </button>
            </div>
            <div role="group" aria-label={messages.editorShell.zoomLevel(Math.round(scale * 100))} className="hidden items-center rounded-sm border border-border px-1 sm:flex">
              <button type="button" aria-label={messages.editorShell.zoomOut} title={messages.editorShell.zoomOut} onClick={() => step(-0.1)} className={STEP}>
                <Minus aria-hidden className="size-3" />
              </button>
              <span className="w-10 text-center font-medium text-ink tabular-nums">{Math.round(scale * 100)}%</span>
              <button type="button" aria-label={messages.editorShell.zoomIn} title={messages.editorShell.zoomIn} onClick={() => step(0.1)} className={STEP}>
                <Plus aria-hidden className="size-3" />
              </button>
              <button
                type="button"
                aria-label={m.fit}
                title={m.fit}
                onClick={() => setZoom(clamp(Math.min((room.width - 64) / size.width, (room.height - 104) / size.height)))}
                className={cn("rounded-button px-2 py-1 font-medium text-ink-muted hover:bg-tint", FOCUS)}
              >
                {messages.editorShell.zoomFit}
              </button>
            </div>
          </div>
        </div>
      </section>
    </StaticChartsContext.Provider>
  );
}
