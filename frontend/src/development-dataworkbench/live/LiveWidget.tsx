import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, CircleAlert, Clock, ImagePlus, X } from "lucide-react";
import { cn } from "cn";

import type { EvidenceRecord } from "@/development-dataworkbench/domain/evidence";
import type { WidgetKind, WidgetModel, WidgetPatch } from "@/development-dataworkbench/domain/widget";
import { resolvedSectionStyle } from "@/development-dataworkbench/domain/widget-sections";
import { messages } from "@/development-dataworkbench/platform/messages";
import { BarWidgetBody } from "@/development-dataworkbench/features/widgets/bar-widget";
import { LineWidgetBody } from "@/development-dataworkbench/features/widgets/line-widget";
import { MapWidgetBody } from "@/development-dataworkbench/features/widgets/map-widget";
import { PieWidgetBody } from "@/development-dataworkbench/features/widgets/pie-widget";
import { ScatterWidgetBody } from "@/development-dataworkbench/features/widgets/scatter-widget";
import { StatWidgetBody } from "@/development-dataworkbench/features/widgets/stat-widget";
import { StatsWidgetBody } from "@/development-dataworkbench/features/widgets/stats-widget";
import { TableWidgetBody } from "@/development-dataworkbench/features/widgets/table-widget";
import { StatisticsBody, StatisticsControls } from "@/development-dataworkbench/features/widgets/widget-statistics";
import {
  getImage,
  uploadImage,
  type ApiWidget,
  type ChartContent,
  type ImageContent,
  type KpiContent,
  type MapContent,
  type Mark,
  type Piece,
  type TextContent,
} from "@/development-dataworkbench/services";
import { useEvidenceStore } from "@/development-dataworkbench/state/evidence-store";
import { useCalculation } from "@/development-dataworkbench/state/statistics-store";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { LIVE, change, evidenceOf, marksOf, openClaim, savedMarks, useLive } from "./backend";
import { designedWidget, figureViewOf, useFigureViews, type FigureView } from "./designs";
import { inNames, isMark, piecesOf, textOf, typedNumbers } from "./text";

const m = messages.live;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

function Unchecked({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center gap-1 font-semibold whitespace-nowrap text-error tabular-nums">
      {children}
      <CircleAlert aria-hidden className="size-3.5 shrink-0" />
      <span className="sr-only">{m.notVerified}</span>
    </span>
  );
}

// A number as the API gives it. A verified one opens its claim.
function Figure({ mark, widgetId }: { mark: Mark; widgetId: string }) {
  if (!mark.verified) return <Unchecked>{mark.display}</Unchecked>;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
      {mark.display}
      <button
        type="button"
        aria-label={m.openClaim(mark.display)}
        onClick={(event) => {
          event.stopPropagation();
          openClaim(mark.claim, widgetId);
        }}
        className={cn(
          "nodrag inline-grid size-[1.0625rem] shrink-0 cursor-pointer place-items-center rounded-full bg-success text-card outline-none",
          FOCUS
        )}
      >
        <Check aria-hidden className="size-2.5" strokeWidth={3} />
      </button>
    </span>
  );
}

function Pieces({ pieces, widgetId, named }: { pieces: Piece[]; widgetId: string; named: ReadonlySet<string> }) {
  return (
    <>
      {pieces.flatMap((piece, index) =>
        isMark(piece)
          ? [<Figure key={index} mark={piece} widgetId={widgetId} />]
          : typedNumbers(piece.text, named).map((part, at) =>
              // Every second part is a number typed by hand, which has no claim.
              at % 2 === 1 ? (
                <Unchecked key={`${index}.${at}`}>{part}</Unchecked>
              ) : (
                <Fragment key={`${index}.${at}`}>{part}</Fragment>
              )
            )
      )}
    </>
  );
}

// The chart styles the API offers for a chart, while the report takes edits. The choice is saved there.
function ChartStyles({ api, content }: { api: ApiWidget; content: ChartContent }) {
  const editable = useLive((state) => state.report?.status === "draft");
  if (!editable || content.allowed_chart_types.length < 2) return null;
  return (
    <div role="group" aria-label={m.chartType} data-print-hide className="flex flex-wrap justify-end gap-1 self-end">
      {content.allowed_chart_types.map((type) => (
        <button
          key={type}
          type="button"
          aria-pressed={type === content.chart_type}
          onClick={() => change(api.id, { content: { ...content, chart_type: type } })}
          className={cn(
            "nodrag rounded-sm border border-border px-2 py-0.5 text-xs font-semibold",
            type === content.chart_type ? "bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
            FOCUS
          )}
        >
          {m.chartTypes[type]}
        </button>
      ))}
    </div>
  );
}

// Key figures of several economies: the first alone, or one each. Kept in this browser (see designs.ts).
function FigureViews({ api, view }: { api: ApiWidget; view: FigureView }) {
  const setView = useFigureViews((state) => state.setView);
  if ((api.content as KpiContent).items.length < 2) return null;
  return (
    <div role="group" aria-label={m.figureView} data-print-hide className="flex flex-wrap justify-end gap-1 self-end">
      {(["one", "all"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === view}
          onClick={() => setView(api.id, option)}
          className={cn(
            "nodrag rounded-sm border border-border px-2 py-0.5 text-xs font-semibold",
            option === view ? "bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
            FOCUS
          )}
        >
          {m.figureViews[option]}
        </button>
      ))}
    </div>
  );
}

// The designed widget of each kind the API's data is drawn in.
const DESIGNED: Partial<Record<WidgetKind, (props: { widget: WidgetModel }) => React.ReactNode>> = {
  bar: BarWidgetBody,
  line: LineWidgetBody,
  area: LineWidgetBody,
  scatter: ScatterWidgetBody,
  pie: PieWidgetBody,
  stat: StatWidgetBody,
  stats: StatsWidgetBody,
  datatable: TableWidgetBody,
};

// The latest value of each economy, shaded on the map. Each value is listed under it with its mark, so
// it opens its claim as every other number does.
function LiveMap({ widget, content }: { widget: WidgetModel; content: MapContent }) {
  const drawn: WidgetModel = {
    ...widget,
    content: { kind: "map", data: content.values.map((row) => ({ label: row.economy, value: row.value })) },
  };
  return (
    <div className="flex flex-1 flex-col gap-2">
      {/* The map's own minimum height is this box's, so the map never runs over the values below
          (owner request 2026-12-14). A widget too small for all of it scrolls instead. */}
      <div className="flex flex-1 flex-col">
        <MapWidgetBody widget={drawn} stack />
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {content.values.map((row) => (
          <li key={row.economy} className="min-w-0 break-words">
            {row.name}: <Figure mark={row} widgetId={widget.id} />
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">{m.mapNote(content.unit, content.year)}</p>
    </div>
  );
}

// A picture the author chose. It is fetched with the same sign-in as every call, so it is drawn from a
// local copy. With none yet, a draft offers to upload one.
function LiveImage({ api, content }: { api: ApiWidget; content: ImageContent }) {
  const editable = useLive((state) => state.report?.status === "draft");
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!content.image_id) return;
    let made: string | null = null;
    let gone = false;
    getImage(content.image_id).then(
      (blob) => {
        if (gone) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      },
      () => {
        if (!gone) setFailed(m.imageMissing);
      }
    );
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [content.image_id]);
  const choose = (file: File | undefined) => {
    if (!file) return;
    setFailed(null);
    setUploading(true);
    uploadImage(file).then(
      (image) => {
        setUploading(false);
        change(api.id, { content: { ...content, image_id: image.id } });
      },
      (error: unknown) => {
        setUploading(false);
        setFailed(error instanceof Error && error.message ? error.message : m.imageFailed);
      }
    );
  };
  return (
    <div className="flex h-full min-h-32 flex-col items-center justify-center gap-2">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a local copy of the API's picture, which next/image cannot load
        <img
          src={url}
          alt={content.alt}
          className={cn("size-full min-h-0 flex-1", content.fit === "cover" ? "object-cover" : "object-contain")}
        />
      ) : null}
      {editable ? (
        <>
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="nodrag"
            disabled={uploading}
            onClick={(event) => {
              event.stopPropagation();
              input.current?.click();
            }}
          >
            <ImagePlus aria-hidden />
            {uploading ? m.imageUploading : content.image_id ? m.imageReplace : m.imageChoose}
          </Button>
        </>
      ) : !content.image_id ? (
        <p className="text-sm text-ink-muted">{m.imageNone}</p>
      ) : null}
      {failed ? (
        <p role="alert" className="text-sm text-error">
          {failed}
        </p>
      ) : null}
    </div>
  );
}

// The content of a widget the API made, once it has data. Until then the frame shows its plan and its state.
export function LiveWidgetBody({ widget }: { widget: WidgetModel }) {
  const claims = useLive((state) => state.report?.claims);
  const views = useFigureViews((state) => state.views);
  const statistics = useCalculation(widget.id).view;
  // A number in the name of an indicator is part of the name, as the API counts it.
  const named = useMemo(() => inNames(Object.values(claims ?? {}).map((claim) => claim.indicator)), [claims]);
  if (!("api" in widget.content)) return null;
  const { api } = widget.content;
  // No data yet: the frame shows the proposed state or the progress instead.
  if (!api.content) return null;
  const count = api.verified;
  const figures = figureViewOf(api, views);
  const designed = designedWidget(widget, api, figures);
  const Designed = designed ? DESIGNED[designed.content.kind] : undefined;
  return (
    // A container, so what is inside sizes to the widget, not the screen (owner request 2026-12-14).
    // In a small widget the parts keep their least heights, one under the other, and the widget scrolls.
    <div className={cn("@container flex flex-col gap-3", ["chart", "map", "image", "kpi"].includes(api.type) && "h-full")}>
      {api.type === "narrative"
        ? (api.content as TextContent).blocks.map((block, index) => (
            // The body takes the content section's size from the format bar (14px unless changed), and a
            // heading is one step larger, so a text widget matches the others (owner request 2026-12-14).
            <p
              key={index}
              className={cn("break-words", block.type === "heading" && "font-semibold")}
              style={{ fontSize: `${resolvedSectionStyle(widget.sections, "content").size + (block.type === "heading" ? 2 : 0)}px` }}
            >
              <Pieces pieces={block.children} widgetId={api.id} named={named} />
            </p>
          ))
        : null}
      {api.type === "chart" || api.type === "table" ? (
        <div className="flex flex-wrap items-start justify-between gap-1">
          <StatisticsControls widget={widget} />
          {api.type === "chart" && statistics === "values" ? <ChartStyles api={api} content={api.content as ChartContent} /> : null}
        </div>
      ) : null}
      {api.type === "kpi" ? <FigureViews api={api} view={figures} /> : null}
      {Designed && designed ? (
        // Each part keeps the room it needs, so nothing is drawn over the part below: a chart at least
        // its chart's height. A widget too small scrolls (the frame's content area) instead.
        <div className={cn("min-w-0", api.type === "chart" ? "min-h-48 flex-1" : api.type === "kpi" && "flex-1")}>
          <StatisticsBody widget={widget}>
            <Designed widget={designed} />
          </StatisticsBody>
        </div>
      ) : null}
      {api.type === "map" ? <LiveMap widget={widget} content={api.content as MapContent} /> : null}
      {api.type === "image" ? <LiveImage api={api} content={api.content as ImageContent} /> : null}
      {api.insight && api.insight.children.length > 0 ? (
        <p className="rounded-lg bg-tint px-3 py-2 text-sm break-words">
          <Pieces pieces={api.insight.children} widgetId={api.id} named={named} />
        </p>
      ) : null}
      {count && count.n < count.m ? (
        <p className="text-sm font-semibold text-error">{m.verifiedCount(count.n, count.m)}</p>
      ) : null}
    </div>
  );
}

// What the author may change besides the title: the text of a text widget, the insight of the others.
export function LiveWidgetEditor({
  widget,
  onChange,
}: {
  widget: WidgetModel;
  onChange: (patch: WidgetPatch) => void;
}) {
  const id = useId();
  if (!("api" in widget.content)) return null;
  const { kind, api } = widget.content;
  if (!api.content) return null;
  const set = (next: Partial<ApiWidget>) => onChange({ content: { kind, api: { ...api, ...next } } });
  const text = api.type === "narrative" ? (api.content as TextContent) : null;
  if (api.type === "image") {
    const picture = api.content as ImageContent;
    return (
      <div className="grid gap-1.5">
        <Label htmlFor={id}>{m.imageAlt}</Label>
        <Textarea
          id={id}
          rows={3}
          maxLength={500}
          value={picture.alt}
          onChange={(event) => set({ content: { ...picture, alt: event.target.value } })}
        />
        <p className="text-xs text-muted-foreground">{m.imageAltHint}</p>
      </div>
    );
  }
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{text ? m.text : m.insight}</Label>
      {text ? (
        <Textarea
          id={id}
          rows={7}
          value={text.blocks.map((block) => textOf(block.children)).join("\n\n")}
          onChange={(event) =>
            set({
              content: {
                blocks: event.target.value.split("\n\n").map((part, index) => ({
                  type: text.blocks[index]?.type ?? "paragraph",
                  children: piecesOf(part, savedMarks(api.id, index, part)),
                })),
              },
            })
          }
        />
      ) : (
        <Textarea
          id={id}
          rows={3}
          value={textOf(api.insight?.children ?? [])}
          onChange={(event) =>
            set({ insight: { children: piecesOf(event.target.value, savedMarks(api.id, "insight")) } })
          }
        />
      )}
      <p className="text-xs text-muted-foreground">{m.numbersHint}</p>
    </div>
  );
}

/**
 * The evidence of the number that was pressed, or of the first number of the widget. Undefined for
 * a widget the API did not make, null until the claim is there.
 */
export function useLiveEvidence(widget: WidgetModel | undefined): EvidenceRecord | null | undefined {
  const pressed = useLive((state) => state.claimId);
  const [found, setFound] = useState<{ claimId: string; record: EvidenceRecord } | null>(null);
  const api = widget && "api" in widget.content ? widget.content.api : undefined;
  // A number pressed in another widget is not this widget's evidence.
  const own = api ? marksOf([api.content, api.insight]) : [];
  const claimId = pressed && own.some((mark) => mark.claim === pressed) ? pressed : own[0]?.claim;
  const widgetId = widget?.id;
  const title = widget?.title ?? "";
  useEffect(() => {
    if (!claimId || !widgetId) return;
    let current = true;
    evidenceOf(claimId, widgetId, title).then(
      (record) => {
        if (current) setFound({ claimId, record });
      },
      () => {
        if (!current) return;
        // The panel stays shut and says why. Pressing the number again tries again.
        useLive.setState({ notice: m.evidenceFailed, claimId: null });
        useEvidenceStore.getState().close();
      }
    );
    return () => {
      current = false;
    };
  }, [claimId, widgetId, title]);
  if (!api) return undefined;
  return found && found.claimId === claimId ? found.record : null;
}

// What could not be done, at the top of the screen until it is dismissed. A job that waits to start is said
// in the same place, politely, until it starts.
export function LiveNotice() {
  const notice = useLive((state) => state.notice);
  const waiting = useLive((state) => state.waiting);
  if (!LIVE) return null;
  return (
    <div
      data-print-hide
      className="pointer-events-none fixed inset-x-4 top-4 z-[100] mx-auto flex w-fit max-w-2xl flex-col items-center gap-2"
    >
      {/* Always there, so its text is read out when it comes. */}
      <div role="status">
        {waiting ? (
          <p className="pointer-events-auto flex items-start gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm shadow-md">
            <Clock aria-hidden className="mt-0.5 size-4 shrink-0" />
            {m.waiting}
          </p>
        ) : null}
      </div>
      {notice ? (
        <div
          role="alert"
          className="pointer-events-auto flex items-start gap-3 rounded-lg border border-error-icon bg-error-bg px-4 py-3 text-sm text-error shadow-md"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>{notice}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={m.dismiss}
            onClick={() => useLive.setState({ notice: null })}
            className={FOCUS}
          >
            <X aria-hidden />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
