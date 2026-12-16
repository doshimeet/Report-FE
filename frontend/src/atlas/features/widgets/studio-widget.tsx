import { useContext, useId, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { ArrowRight, Check, Circle, GripVertical, Square, Star } from "lucide-react";
import { create } from "zustand";

import { AlignmentGuides } from "@/atlas/canvas/AlignmentGuides";
import { alignmentGuides, type AlignmentGuide } from "@/atlas/domain/layout";
import { groupedIds, isGroup, safeLink, studioOf, tableRows, type StudioContent } from "@/atlas/domain/studio-widget";
import type { WidgetModel, WidgetPatch } from "@/atlas/domain/widget";
import { moveToSection, useLive } from "@/atlas/live/backend";
import { LiveWidgetBody } from "@/atlas/live/LiveWidget";
import { useStudioChoices } from "@/atlas/live/studio-filters";
import { useDraftStore } from "@/atlas/state/draft-store";
import { useViewStore } from "@/atlas/state/view-store";
import { StaticChartsContext } from "@/components/ui/charts/static-charts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const icons = { star: Star, circle: Circle, square: Square, check: Check, arrow: ArrowRight };
const words = (body = "") => [...new Set(body.split("\n").map((line) => line.trim()).filter(Boolean))];
const isMedia = (kind: StudioContent["kind"]) => kind === "image" || kind === "audio" || kind === "video";
const isGraphic = (kind: StudioContent["kind"]) => ["shape", "icon", "connector", "line-rule"].includes(kind);

export function StudioGraphic({ content, fitBox = false }: { content: StudioContent; fitBox?: boolean }) {
  const { kind, variant, color, stroke = 2, background } = content;
  const Icon = icons[variant as keyof typeof icons] ?? Star;
  if (kind === "icon") return <Icon aria-hidden className="mx-auto size-16" color={color} strokeWidth={stroke} />;
  if (fitBox) {
    const lockRatio = variant === "circle" || variant === "square";
    const outline = { vectorEffect: "non-scaling-stroke" as const };
    return <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio={lockRatio ? "xMidYMid meet" : "none"}
      className="block h-full w-full" fill={background ?? "none"} stroke={color ?? "currentColor"} strokeWidth={stroke}>
      {kind === "line-rule" ? <path d="M3 50H97" {...outline} /> :
        kind === "connector" ? <path d="M4 90L94 10M81 10H94V25" strokeLinejoin="round" fill="none" {...outline} /> :
          variant === "triangle" ? <path d="M50 5L95 94H5Z" {...outline} /> :
            variant === "diamond" ? <path d="M50 5L95 50L50 95L5 50Z" {...outline} /> :
              variant === "circle" || variant === "ellipse" ? <ellipse cx="50" cy="50" rx="45" ry="45" {...outline} /> :
                <rect x="5" y="5" width="90" height="90" {...outline} />}
    </svg>;
  }
  return (
    <svg aria-hidden viewBox="0 0 240 104" className="mx-auto h-auto w-full max-w-72" fill={background ?? "none"}
      stroke={color ?? "currentColor"} strokeWidth={stroke}>
      {kind === "connector" || kind === "line-rule" ? <>
        <path d={kind === "connector" ? "M12 82 L228 22 M212 18 L228 22 L218 38" : "M12 52 H228"} />
      </> : variant === "ellipse" ? <ellipse cx="120" cy="52" rx="104" ry="36" />
        : variant === "diamond" ? <path d="M120 10 L220 52 L120 94 L20 52 Z" />
          : variant === "triangle" ? <path d="M120 10 L220 94 L20 94 Z" />
        : <rect x="14" y="12" width="212" height="80" rx="8" />}
    </svg>
  );
}

function ManualChart({ content }: { content: StudioContent }) {
  const points = tableRows(content.body).flatMap(([label, value]) =>
    value?.trim() && Number.isFinite(Number(value)) ? [{ label, value: Number(value) }] : []);
  if (!points.length) return <p className="text-sm text-ink-muted">Paste labels and values in Settings.</p>;
  const minimum = Math.min(0, ...points.map(({ value }) => value));
  const maximum = Math.max(0, ...points.map(({ value }) => value));
  const scale = (value: number) => 150 - (value - minimum) * 136 / (maximum - minimum || 1);
  const x = (index: number) => (index + 0.5) * 320 / points.length;
  const path = points.map(({ value }, index) => `${index ? "L" : "M"}${x(index)},${scale(value)}`).join(" ");
  const color = content.color ?? "currentColor";
  return <figure>
    <svg viewBox="0 0 320 158" className="w-full" role="img" aria-label={content.caption || points.map(({ label, value }) => `${label}: ${value}`).join(", ")}>
      <path d={`M0 ${scale(0)}H320`} stroke={color} opacity=".4" />
      {content.variant === "bar" || content.variant === "rectangle" ? points.map(({ label, value }, index) => (
        <rect key={index} x={x(index) - 110 / points.length} y={Math.min(scale(value), scale(0))}
          width={220 / points.length} height={Math.abs(scale(value) - scale(0))} fill={color}><title>{label}: {value}</title></rect>
      )) : <>
        {content.variant === "area" && <path d={`${path} L${x(points.length - 1)},${scale(0)} L${x(0)},${scale(0)} Z`} fill={color} opacity=".2" />}
        <path d={path} fill="none" stroke={color} strokeWidth="2" />
        {points.map(({ label, value }, index) => <circle key={index} cx={x(index)} cy={scale(value)} r="3" fill={color}><title>{label}: {value}</title></circle>)}
      </>}
    </svg>
    <figcaption className="flex flex-wrap gap-x-3 text-xs">{points.map(({ label, value }, index) => <span key={index}>{label} · {value}</span>)}</figcaption>
  </figure>;
}

function selectWidget(id: string) {
  const view = useViewStore.getState();
  view.select(id);
  view.requestReveal(id);
}

const useSectionDrop = create<{ target: { sectionId: string; beforeId?: string } | null }>(() => ({ target: null }));

function sectionAtPointer(x: number, y: number) {
  const pointed = document.elementFromPoint(x, y);
  if (!pointed?.closest(".react-flow")) return undefined;
  const section = pointed.closest<HTMLElement>("[data-report-section]") ??
    pointed.closest("article")?.querySelector<HTMLElement>("[data-report-section]");
  const sectionId = section?.dataset.reportSection;
  const beforeId = pointed.closest<HTMLElement>("[data-section-member]")?.dataset.sectionMember;
  return { sectionId: sectionId ?? null, beforeId };
}

function SectionDragHandle({ widget }: { widget: WidgetModel }) {
  const origin = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const reset = () => {
    origin.current = null;
    useSectionDrop.setState({ target: null });
  };
  return <button type="button" className="nodrag nopan cursor-grab touch-none rounded-sm p-1 text-ink-muted hover:bg-muted active:cursor-grabbing"
    aria-label={`Move ${widget.title}`} title="Drag to another section or to an empty part of the report"
    onClick={(event) => {
      event.stopPropagation();
      if (!dragged.current) selectWidget(widget.id);
      dragged.current = false;
    }}
    onPointerDown={(event) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      origin.current = { x: event.clientX, y: event.clientY };
      dragged.current = false;
      event.currentTarget.setPointerCapture(event.pointerId);
    }} onPointerMove={(event) => {
      const start = origin.current;
      if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) < 4) return;
      dragged.current = true;
      const target = sectionAtPointer(event.clientX, event.clientY);
      useSectionDrop.setState({ target: target?.sectionId && target.beforeId !== widget.id ?
        { sectionId: target.sectionId, beforeId: target.beforeId } : null });
    }} onPointerUp={(event) => {
      const originAtRelease = origin.current;
      const moved = dragged.current || Boolean(originAtRelease && Math.hypot(event.clientX - originAtRelease.x, event.clientY - originAtRelease.y) >= 4);
      const target = moved && originAtRelease ? sectionAtPointer(event.clientX, event.clientY) : undefined;
      reset();
      dragged.current = moved;
      if (target && target.beforeId !== widget.id) void moveToSection(widget.id, target.sectionId, target.beforeId);
    }} onPointerCancel={reset} onLostPointerCapture={reset} onKeyDown={(event) => { if (event.key === "Escape") reset(); }}>
    <GripVertical aria-hidden className="size-4" />
  </button>;
}

function SectionMemberResize({ widget }: { widget: WidgetModel }) {
  const drag = useRef<{ x: number; y: number; scale: number; width: number; height: number; maxWidth: number } | null>(null);
  const [preview, setPreview] = useState<{ width: number; height: number; guides: AlignmentGuide[] } | null>(null);
  const sizeAt = (event: PointerEvent<HTMLButtonElement>) => {
    const start = drag.current;
    if (!start) return null;
    return { width: Math.round(Math.max(Math.min(304, start.maxWidth), Math.min(start.maxWidth, start.width + (event.clientX - start.x) / start.scale))),
      height: Math.round(Math.max(140, Math.min(784, start.height + (event.clientY - start.y) / start.scale))) };
  };
  return <>
    {preview ? <AlignmentGuides guides={preview.guides} /> : null}
    <button type="button" className="nodrag nopan absolute -right-1 -bottom-1 z-10 size-5 cursor-nwse-resize touch-none rounded-sm border border-border bg-card text-xs text-primary"
      aria-label={`Resize ${widget.title}. Use Settings for exact dimensions.`} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => {
        if (event.key === "Escape") { drag.current = null; setPreview(null); }
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectWidget(widget.id); }
      }} onPointerDown={(event) => {
        if (event.button !== 0) return;
        const item = event.currentTarget.closest<HTMLElement>("[data-section-member]");
        if (!item?.offsetWidth) return;
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, scale: item.getBoundingClientRect().width / item.offsetWidth,
          width: item.offsetWidth, height: item.offsetHeight, maxWidth: item.parentElement?.clientWidth ?? item.offsetWidth };
      }} onPointerMove={(event) => {
        const size = sizeAt(event);
        const item = event.currentTarget.closest<HTMLElement>("[data-section-member]");
        const section = item?.closest<HTMLElement>("[data-report-section]");
        if (!size || !item || !section || !drag.current) return;
        const anchor = item.getBoundingClientRect();
        const scale = drag.current.scale;
        const references = [section, ...Array.from(section.querySelectorAll("[data-section-member]"))].filter((ref) => ref !== item).map((ref) => {
          const box = ref.getBoundingClientRect();
          return { x: (box.left - anchor.left) / scale, y: (box.top - anchor.top) / scale, width: box.width / scale, height: box.height / scale };
        });
        setPreview({ ...size, guides: alignmentGuides({ x: 0, y: 0, ...size }, references, 6 / scale) });
      }} onPointerUp={(event) => {
        const size = sizeAt(event);
        if (size && drag.current && (Math.abs(event.clientX - drag.current.x) > 3 || Math.abs(event.clientY - drag.current.y) > 3)) {
          useDraftStore.getState().updateWidget(widget.id, size);
        } else {
          selectWidget(widget.id);
        }
        drag.current = null;
        setPreview(null);
      }} onPointerCancel={() => { drag.current = null; setPreview(null); }}>
      <span aria-hidden>◢</span>
    </button>
    {preview ? <div aria-hidden className="pointer-events-none absolute top-0 left-0 z-40 border border-dashed border-primary"
      style={{ width: preview.width, height: preview.height }} /> : null}
  </>;
}

export function StudioWidgetBody({ widget }: { widget: WidgetModel }) {
  const content = studioOf(widget);
  const widgets = useDraftStore((state) => state.widgets);
  const staticView = useContext(StaticChartsContext);
  const selectedMember = useViewStore((state) =>
    !staticView && content?.targets?.includes(state.selectedId ?? "") ? state.selectedId : null);
  const status = useLive((state) => state.report?.status);
  const id = useId();
  const hover = useSectionDrop((state) => state.target?.sectionId === widget.id ? state.target : null);
  const chosen = useStudioChoices((state) => state.values[widget.id]);
  const choose = useStudioChoices((state) => state.choose);
  if (!content) return null;
  const { kind, body, label, caption, credit, image } = content;
  const url = safeLink(content.url);
  const style: CSSProperties = { color: content.color, backgroundColor: content.background ?? undefined,
    textAlign: content.align, fontSize: content.font_size, padding: content.padding ?? 12 };
  let view;
  if (isMedia(kind)) {
    view = <figure className="grid gap-2">
      {/* A widget may contain a local image or an external source chosen by the editor. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image ? <img src={image} alt={label ?? ""} className="max-h-56 w-full" style={{ objectFit: content.fit }} /> : null}
      {kind === "video" && url && !staticView ? <video controls preload="none" src={url} poster={image || undefined} className="max-h-52 w-full" /> : null}
      {kind === "audio" && url && !staticView ? <audio controls preload="none" src={url} className="w-full" /> : null}
      {url ? <a className="nodrag underline" href={url} target="_blank" rel="noreferrer">{label || `Open ${kind}`}</a> : null}
      {!image && !url ? <p className="text-sm text-ink-muted">Add media in Settings.</p> : null}
      {caption || credit ? <figcaption className="text-sm">{[caption, credit].filter(Boolean).join(" · ")}</figcaption> : null}
      {body ? <p className="whitespace-pre-wrap text-sm">{body}</p> : null}
    </figure>;
  } else if (isGroup(content)) {
    const children = (content.targets ?? []).flatMap((key) => widgets.filter((child) => child.id === key && !child.hidden));
    const active = children.find((child) => child.id === (staticView ? content.selection : chosen ?? content.selection)) ?? children[0];
    const hasViews = kind === "view-switcher";
    const canMove = !staticView && (status === "draft" || status === "outline");
    const columns = content.layout === "row" ? children.length : ["columns", "grid"].includes(content.layout ?? "") ? content.columns ?? 2 : 1;
    const firstColumn = content.first_column ?? 50;
    const columnWidths = content.layout === "columns" && columns === 2
      ? `minmax(0,${firstColumn}fr) minmax(0,${100 - firstColumn}fr)` : `repeat(${Math.max(1, columns)}, minmax(0, 1fr))`;
    view = <div data-report-section={kind === "container" ? widget.id : undefined}
      className={`grid gap-2 ${!staticView && hover && !hover.beforeId ? "outline-2 outline-offset-4 outline-primary" : ""}`}>
      {hasViews && !staticView && children.length > 0 ? <select aria-label="Active view" className="nodrag h-9 rounded-md border bg-card px-2"
        value={active?.id ?? ""} onChange={(event) => choose(widget.id, event.target.value)}>
        {children.map((child) => <option key={child.id} value={child.id}>{child.title}</option>)}
      </select> : null}
      <div className="grid items-start" style={{ gap: content.gap, gridTemplateColumns: columnWidths }}>
        {(hasViews && !staticView ? active ? [active] : [] : children).map((child, index) => <div key={child.id}
          data-print-hide={hasViews && staticView && child.id !== active?.id ? true : undefined}
          className={hasViews && staticView && child.id !== active?.id ? "absolute -left-[3000px] w-[500px]" : "min-w-0"}
          style={content.layout === "layered" && !hasViews ? { gridArea: "1 / 1",
            margin: `${content.offsets?.[child.id]?.[1] ?? index * 10}px 0 0 ${content.offsets?.[child.id]?.[0] ?? index * 14}px` }
            : content.layout === "grid" && child.size === "full" ? { gridColumn: "1 / -1" } : undefined}>
          <section data-print-widget={staticView ? child.id : undefined} data-section-member={child.id}
          data-widget-selected={selectedMember === child.id || undefined}
          className={`relative min-w-0 rounded-md border border-border bg-card p-2 ${staticView ? "" : "nodrag nopan"} ${selectedMember === child.id || (!staticView && hover?.beforeId === child.id) ? "ring-2 ring-primary" : ""}`}
          style={{ width: child.width ? `min(100%, ${child.width}px)` : undefined, height: child.height }}
          onClick={staticView ? undefined : (event) => {
            event.stopPropagation();
            useViewStore.getState().select(child.id);
          }}
          onDoubleClick={staticView ? undefined : (event) => event.stopPropagation()}
          >
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
              {canMove ? <SectionDragHandle widget={child} /> : null}{child.title}
            </h3>
            {!staticView ? <button type="button" className="nodrag text-xs underline" aria-label={`Settings for ${child.title}`}>Settings</button> : null}
          </div>
          <div className={child.content.kind === "chart" ? "h-52" : "nowheel overflow-auto"} style={child.height ? { maxHeight: Math.max(68, child.height - 56) } : undefined}>{studioOf(child) ? <StudioWidgetBody widget={child} /> : <LiveWidgetBody widget={child} />}</div>
          {child.proposed && child.description ? <p className="text-xs text-ink-muted">{child.description}</p> : null}
          {child.citation ? <p className="mt-2 text-xs text-ink-muted">{child.citation}</p> : null}
          {canMove ? <SectionMemberResize widget={child} /> : null}
        </section></div>)}
      </div>
      {!children.length ? <p className="rounded-md border border-dashed border-border px-3 py-4 text-sm text-ink-muted">{hasViews ? "Select widgets in Settings." : "Drag a widget here or use Add widget while this section is selected."}</p> : null}
    </div>;
  } else if (kind === "filter") {
    const options = words(body);
    const value = (staticView ? content.selection : chosen ?? content.selection) ?? "";
    view = staticView ? <p>{label || widget.title}: {value || "All"}</p> : <div className="grid gap-2">
      <Label htmlFor={id}>{label || widget.title}</Label>
      <select id={id} className="nodrag h-9 rounded-md border bg-card px-2" value={options.includes(value) ? value : ""}
        onChange={(event) => choose(widget.id, event.target.value)}>
        <option value="">All</option>{options.map((option) => <option key={option}>{option}</option>)}
      </select>
    </div>;
  } else if (kind === "manual-table") {
    const [header, ...rows] = tableRows(body);
    view = header ? <div className="nowheel overflow-x-auto"><table className="w-full border-collapse text-sm">
      <thead className="bg-tint"><tr>{header.map((column, index) => <th key={index} scope="col" className="border p-2 text-start">{column}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, at) => <td key={at} className="border p-2">{cell}</td>)}</tr>)}</tbody>
    </table></div> : <p className="text-sm text-ink-muted">Paste a table in Settings.</p>;
  } else if (kind === "manual-chart") {
    view = <ManualChart content={content} />;
  } else if (kind === "value") {
    view = <><p className="text-3xl font-bold tabular-nums">{body || "—"}</p><p>{label}</p></>;
  } else if (kind === "contents") {
    const grouped = groupedIds(widgets);
    const entries = widgets.filter((item) => item.id !== widget.id && !item.hidden && !grouped.has(item.id) && studioOf(item)?.kind !== "page-break");
    view = <ol className="list-decimal space-y-1 px-5">{entries.map((item) => <li key={item.id}>
      {staticView ? item.title : <button type="button" className="nodrag text-start underline" onClick={() => selectWidget(item.id)}>{item.title}</button>}
    </li>)}</ol>;
  } else if (kind === "sources") {
    const citations = [...new Set([...words(body), ...widgets.filter((item) => !item.hidden).map((item) => item.citation).filter(Boolean)])];
    view = citations.length ? <ul className="list-disc space-y-1 px-5 text-sm">{citations.map((source) => <li key={source}>{source}</li>)}</ul>
      : <p className="text-sm text-ink-muted">Add sources in Settings or connect a data widget.</p>;
  } else if (kind === "link") {
    view = url ? <a className="nodrag underline" href={url} target="_blank" rel="noreferrer">{label || url}</a> : <p>Add a link in Settings.</p>;
  } else if (kind === "page-break") {
    view = <div className="border-t border-dashed border-current pt-2 text-sm">Next page</div>;
  } else if (isGraphic(kind)) {
    view = <><StudioGraphic content={content} />{label ? <p>{label}</p> : null}</>;
  } else {
    view = <p className="whitespace-pre-wrap">{body || "Add a note in Settings."}</p>;
  }
  return <div className="nodrag nowheel min-w-0 overflow-auto" style={style}>
    {view}
    {!isMedia(kind) && caption ? <p className="mt-2 text-sm">{caption}</p> : null}
  </div>;
}

export function StudioWidgetEditor({ widget, onChange }: { widget: WidgetModel; onChange: (patch: WidgetPatch) => void }) {
  const widgets = useDraftStore((state) => state.widgets);
  const [error, setError] = useState("");
  const content = studioOf(widget);
  if (!content || !("api" in widget.content)) return null;
  const { api } = widget.content;
  const { kind } = content;
  const studio = content;
  const update = (next: Partial<StudioContent>) => onChange({ content: { kind, api: { ...api, content: { ...studio, ...next } } } });
  const field = (key: "label" | "caption" | "credit" | "body" | "url", title: string, multiline = false) => <label className="grid gap-1.5 text-sm font-medium">
    {title}{multiline ? <Textarea rows={4} value={studio[key] ?? ""} maxLength={key === "body" ? 18000 : 1000} onChange={(event) => update({ [key]: event.target.value })} />
      : <Input key={`${widget.id}-${key}`} defaultValue={studio[key] ?? ""} maxLength={key === "url" ? 2048 : key === "caption" ? 1000 : 500}
        onBlur={(event) => { const value = event.target.value.trim();
          if (key === "url" && value && !safeLink(value)) { setError("Enter an HTTP or HTTPS URL."); return; }
          setError(""); update({ [key]: value }); }} />}
  </label>;
  const select = <K extends keyof StudioContent>(key: K, title: string, choices: readonly (StudioContent[K] & string)[], fallback: string) =>
    <label className="grid gap-1.5 text-sm font-medium">{title}<select className="h-9 rounded-md border border-input bg-card px-2"
      value={String(studio[key] ?? fallback)} onChange={(event) => update({ [key]: event.target.value })}>
      {choices.map((choice) => <option key={choice}>{choice}</option>)}
    </select></label>;
  const targets = studio.targets ?? [];
  const group = isGroup(studio);
  const occupied = groupedIds(widgets.filter((item) => item.id !== widget.id));
  const candidates = widgets.filter((item) => item.id !== widget.id && !item.hidden && (group
    ? !occupied.has(item.id) && !isGroup(studioOf(item)) && studioOf(item)?.kind !== "page-break"
    : "api" in item.content && ["chart", "table", "kpi"].includes(item.content.api.type)));
  return <div className="grid gap-4">
    {isMedia(kind) ? <>
      {kind !== "audio" ? <label className="grid gap-1.5 text-sm font-medium">{kind === "video" ? "Poster image" : "Image file"}
        <Input type="file" accept="image/png,image/jpeg" onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          if (file.size > 2_000_000) { setError("Use a PNG or JPEG of at most 2 MB."); return; }
          try {
            const bitmap = await createImageBitmap(file);
            const fits = bitmap.width * bitmap.height <= 12_000_000;
            bitmap.close();
            if (!fits) { setError("Use an image of at most 12 megapixels."); return; }
            const reader = new FileReader();
            reader.onload = () => { setError(""); update({ image: String(reader.result) }); };
            reader.onerror = () => setError("The image could not be read.");
            reader.readAsDataURL(file);
          } catch { setError("Choose a valid PNG or JPEG."); }
        }} /></label> : null}
      {studio.image && <Button type="button" size="sm" variant="outline" onClick={() => update({ image: "" })}>Remove image</Button>}
      {field("url", kind === "image" ? "Image source link" : "Media URL")}
      {field("label", kind === "image" ? "Alternative text" : "Link label")}
      {field("credit", "Credit")}
      {kind !== "audio" ? select("fit", "Image fit", ["contain", "cover"], "contain") : null}
      {kind !== "image" ? field("body", "Transcript", true) : null}
    </> : null}
    {kind === "value" ? <>{field("body", "Value", true)}{field("label", "Label or unit")}</> : null}
    {kind === "manual-table" ? field("body", "Table rows. Paste from a spreadsheet. The first row contains headings.", true) : null}
    {kind === "manual-chart" ? <>{field("body", "Chart data. Paste one label and one number per row from a spreadsheet.", true)}
      {select("variant", "Chart type", ["bar", "line", "area"], "bar")}</> : null}
    {kind === "shape" ? select("variant", "Shape", ["rectangle", "ellipse", "circle", "diamond", "triangle"], "rectangle") : null}
    {kind === "icon" ? select("variant", "Icon", ["star", "circle", "square", "check", "arrow"], "star") : null}
    {isGraphic(kind) ? field("label", "Label") : null}
    {kind === "footnote" ? field("body", "Note", true) : null}
    {kind === "sources" ? field("body", "Additional sources. Enter one per line.", true) : null}
    {kind === "link" ? <>{field("label", "Link label")}{field("url", "Destination URL")}</> : null}
    {kind === "container" ? <>{select("layout", "Arrange widgets", ["stack", "row", "columns", "grid", "layered"], "stack")}
      {["columns", "grid"].includes(studio.layout ?? "") && <label className="grid gap-1.5 text-sm">Columns<Input type="number" min={1} max={6}
        value={studio.columns ?? 2} onChange={(event) => update({ columns: Math.min(6, Math.max(1, Number(event.target.value))) })} /></label>}
      {studio.layout === "columns" && (studio.columns ?? 2) === 2 ? <label className="grid gap-1.5 text-sm">First column width (%)
        <Input type="number" min={15} max={85} value={studio.first_column ?? 50}
          onChange={(event) => update({ first_column: Math.min(85, Math.max(15, Number(event.target.value))) })} /></label> : null}
    </> : null}
    {kind === "filter" ? <>{select("field", "Filter by", ["economy", "period"], "economy")}{field("body", "Options. Enter one country name, code, or year per line.", true)}</> : null}
    {group || kind === "filter" ? <fieldset className="grid gap-2 border-t border-border pt-2">
      <legend className="text-sm font-semibold">{group ? "Widgets in this group" : "Widgets this filter controls"}</legend>
      {candidates.length ? candidates.map((item) => <label key={item.id} className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={targets.includes(item.id)} onChange={(event) => {
          const next = event.target.checked ? [...targets, item.id] : targets.filter((key) => key !== item.id);
          const offsets = Object.fromEntries(Object.entries(studio.offsets ?? {}).filter(([key]) => next.includes(key)));
          update({ targets: next, offsets, ...(studio.selection === item.id && !next.includes(item.id) ? { selection: "" } : {}) });
        }} />{item.title}
      </label>) : <p className="text-sm text-ink-muted">Add more widgets to the report to select them here.</p>}
      {group && targets.length > 1 ? <ol className="grid gap-2 text-xs">{targets.map((id, index) => <li key={id} className="grid grid-cols-[1fr_auto] items-center gap-2">
        <span>{widgets.find((item) => item.id === id)?.title}</span>
        <button type="button" disabled={index < 1} className="underline disabled:opacity-40" onClick={() => {
          const next = [...targets]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; update({ targets: next });
        }}>Move earlier</button>
        {studio.layout === "layered" ? <div className="col-span-2 grid grid-cols-2 gap-2">
          {([0, 1] as const).map((axis) => <label key={axis}>{axis === 0 ? "Left" : "Top"}<Input type="number" min={0} max={axis === 0 ? 300 : 240}
            value={studio.offsets?.[id]?.[axis] ?? (axis === 0 ? index * 14 : index * 10)} onChange={(event) => {
              const point: [number, number] = [...(studio.offsets?.[id] ?? [index * 14, index * 10])];
              point[axis] = Math.min(axis === 0 ? 300 : 240, Math.max(0, Number(event.target.value)));
              update({ offsets: { ...studio.offsets, [id]: point } });
            }} /></label>)}
        </div> : null}
      </li>)}</ol> : null}
    </fieldset> : null}
    {kind === "filter" || kind === "view-switcher" ? <label className="grid gap-1.5 text-sm">Default view
      <select className="h-9 rounded-md border border-input bg-card px-2" value={studio.selection ?? ""} onChange={(event) => update({ selection: event.target.value })}>
        <option value="">{kind === "filter" ? "All" : "First widget"}</option>
        {kind === "filter" ? words(studio.body).map((option) => <option key={option}>{option}</option>)
          : candidates.filter((item) => targets.includes(item.id)).map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
      </select></label> : null}
    {kind !== "page-break" ? <details className="border-t border-border pt-3">
      <summary className="cursor-pointer text-sm font-semibold">Appearance</summary>
      <div className="mt-3 grid gap-3">{field("caption", "Caption")}{select("align", "Alignment", ["left", "center", "right"], "left")}
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1 text-sm">Color<Input type="color" value={studio.color ?? "#103c5a"} onChange={(event) => update({ color: event.target.value })} /></label>
          <label className="grid gap-1 text-sm">Background<Input type="color" value={studio.background ?? "#ffffff"} onChange={(event) => update({ background: event.target.value })} /></label>
        </div>
        {studio.background && <Button size="sm" variant="outline" onClick={() => update({ background: null })}>Use theme background</Button>}
        {(["padding", ...(group ? ["gap"] : ["font_size"]), ...(isGraphic(kind) ? ["stroke"] : [])] as const).map((key) => {
          const bounds = key === "font_size" ? [10, 72, 18, "Text size"] as const : key === "stroke" ? [1, 16, 2, "Stroke width"] as const : [0, 48, 12, key === "gap" ? "Gap" : "Padding"] as const;
          return <label key={key} className="grid gap-1 text-sm">{bounds[3]}<Input type="number" min={bounds[0]} max={bounds[1]} value={Number(studio[key as keyof StudioContent] ?? bounds[2])}
            onChange={(event) => update({ [key]: Math.min(bounds[1], Math.max(bounds[0], Number(event.target.value))) })} /></label>;
        })}
      </div>
    </details> : null}
    {error ? <p role="alert" className="text-sm text-error">{error}</p> : null}
  </div>;
}
