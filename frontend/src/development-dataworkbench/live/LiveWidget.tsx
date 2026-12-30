import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { CircleAlert, Clock, CloudOff, ImagePlus, X } from "lucide-react";
import { cn } from "cn";
import { Segmented } from "@/development-dataworkbench/features/editor/property-ui";

import type { ElementLook } from "@/development-dataworkbench/domain/element-look";
import type { EvidenceRecord } from "@/development-dataworkbench/domain/evidence";
import type { WidgetKind, WidgetModel, WidgetPatch } from "@/development-dataworkbench/domain/widget";
import { sectionOf } from "@/development-dataworkbench/domain/report-sections";
import { messages } from "@/development-dataworkbench/platform/messages";
import { InlineText } from "@/development-dataworkbench/features/widget-shell/InlineText";
import { sectionTextClass, sectionTextStyle } from "@/development-dataworkbench/features/widget-shell/section-style";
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
  type CombinedContent,
  type ElementContent,
  type ImageContent,
  type KpiContent,
  type MapContent,
  type Mark,
  type Piece,
  type TextContent,
} from "@/development-dataworkbench/services";
import { useEvidenceStore } from "@/development-dataworkbench/state/evidence-store";
import { ChartLookContext, type ChartLook } from "@/components/ui/charts/chart-look";
import { ElementLookContext } from "@/development-dataworkbench/features/widgets/element-look";
import { VerifiedMark } from "@/components/ui/claim-value";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { LIVE, change, evidenceOf, marksOf, openClaim, saveNow, savedMarks, useLive } from "./backend";
import { ElementDrop } from "./ElementDrop";
import { useElementFocus } from "./element-focus";
import { computationOf, elementWidget } from "@/development-dataworkbench/domain/statistics";
import { usePlaced } from "@/development-dataworkbench/state/statistics-store";
import { isCrowded } from "@/development-dataworkbench/domain/ranked-series";
import { rowsOf } from "@/development-dataworkbench/domain/element-rows";
import { designedWidget, figureViewOf, useFigureViews, type FigureView } from "./designs";
import { blocksOf, textStyleOf, wordsOf } from "./text-content";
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
    <span className="whitespace-nowrap tabular-nums">
      {mark.display}
      <VerifiedMark label={m.openClaim(mark.display)} onOpen={() => openClaim(mark.claim, widgetId)} className="nodrag" />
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
export function ChartStyles({ content, onSave }: { content: ChartContent; onSave: (next: ElementContent) => void }) {
  const editable = useLive((state) => state.report?.status === "draft");
  if (!editable || content.allowed_chart_types.length < 2) return null;
  // Shown in Properties only, as a segmented choice (owner request 2026-12-20).
  return (
    <div className="grid gap-1.5">
      <span className="text-sm text-ink-muted">{m.chartType}</span>
      <Segmented
        label={m.chartType}
        options={content.allowed_chart_types.map((type) => ({ value: type, label: m.chartTypes[type] }))}
        value={content.chart_type}
        onChange={(type) => onSave({ ...content, chart_type: type })}
      />
    </div>
  );
}

// Key figures of several economies: the first alone, or one each. A widget built from elements keeps the
// choice in the API, any other in this browser (see designs.ts).
export function FigureViews({ api, view, onSave }: { api: ApiWidget; view: FigureView; onSave: (next: ElementContent) => void }) {
  const setView = useFigureViews((state) => state.setView);
  const editable = useLive((state) => state.report?.status === "draft");
  const content = api.content as KpiContent;
  if (content.items.length < 2 || (content.figures && !editable)) return null;
  return (
    <div role="group" aria-label={m.figureView} data-print-hide className="flex flex-wrap justify-end gap-1 self-end">
      {(["one", "all"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === view}
          onClick={() => (content.figures ? onSave({ ...content, figures: option }) : setView(api.id, option))}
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

const NO_LOOK: ElementLook = {};

/** A chart's look as the chart views take it. Its colours go by the place of the series. */
function chartLookOf(content: ChartContent | null): ChartLook {
  const look = content?.look;
  if (!content || !look) return {};
  // A pie leaves out an economy with no value. With one series its slices are years, which have no colour of their own.
  const pie = content.chart_type === "pie";
  const drawn = pie ? content.series.filter((one) => one.points.length > 0) : content.series;
  const several = content.series.length > 1;
  const plain = isCrowded(content.series) || (pie && !several) || (content.chart_type === "scatter" && several);
  return {
    xTitle: look.x_title,
    yTitle: look.y_title,
    xLabels: look.x_labels,
    yLabels: look.y_labels,
    grid: look.grid,
    legend: look.legend,
    values: look.values,
    colors: plain ? undefined : drawn.map((one) => look.series?.find((held) => held.of === one.name)?.color ?? (content.series.indexOf(one) % 7) + 1),
  };
}

/** The most values listed in full under a map. PROPOSED (R-35). */
const LISTED = 12;

// The latest value of each economy, shaded on the map. Each value is listed under it with its mark, so
// it opens its claim as every other number does.
function LiveMap({ widget, content }: { widget: WidgetModel; content: MapContent }) {
  const drawn: WidgetModel = {
    ...widget,
    content: { type: "map", data: content.values.map((row) => ({ label: row.economy, value: row.value })) },
  };
  return (
    <div className="flex flex-1 flex-col gap-2">
      {/* The map's own minimum height is this box's, so the map never runs over the values below
          (owner request 2026-12-14). A widget too small for all of it scrolls instead. */}
      <div className="flex flex-1 flex-col">
        <MapWidgetBody widget={drawn} stack />
      </div>
      {/* Many economies: the list scrolls in its own box, so the map keeps its room. */}
      {content.look?.values === false ? null : <ul
        aria-label={m.mapValues}
        tabIndex={content.values.length > LISTED ? 0 : undefined}
        className={cn("flex shrink-0 flex-wrap gap-x-4 gap-y-1 text-sm", content.values.length > LISTED && cn("max-h-20 overflow-y-auto", FOCUS))}
      >
        {content.values.map((row) => (
          <li key={row.economy} className="min-w-0 break-words">
            {row.name}: <Figure mark={row} widgetId={widget.id} />
          </li>
        ))}
      </ul>}
      <p className="text-xs text-muted-foreground">{m.mapNote(content.unit, content.year)}</p>
    </div>
  );
}

// A picture the author chose. It is fetched with the same sign-in as every call, so it is drawn from a
// local copy. With none yet, a draft offers to upload one.
function LiveImage({ content, onSave }: { content: ImageContent; onSave: (next: ElementContent) => void }) {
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
        onSave({ ...content, image_id: image.id });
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

/** Typed words as the API stores them. A number keeps its claim. */
const typedIn = (words: string, widgetId: string, before: TextContent) =>
  blocksOf(words, before, (index, text) => savedMarks(widgetId, index, text));

/** The words of a text, in the formatting chosen for it. They are typed in place while it is edited. */
function LiveText({
  widget,
  content,
  named,
  editing,
  bare,
  onSave,
  onDone,
}: {
  widget: WidgetModel;
  content: TextContent;
  named: ReadonlySet<string>;
  editing: boolean;
  bare: boolean;
  onSave: (next: ElementContent) => void;
  onDone?: () => void;
}) {
  const look = textStyleOf(widget, content);
  const style = sectionTextStyle("content", look);
  const section = sectionOf(widget);
  if (editing) {
    return (
      <InlineText
        value={wordsOf(content)}
        editing
        multiline
        plain={bare}
        label={messages.sections.bodyLabel}
        placeholder={messages.sections.bodyLabel}
        lists
        onCommit={(words) => onSave(typedIn(words, widget.id, content))}
        onDone={onDone}
        className={cn("break-words", sectionTextClass(look))}
        style={style}
      />
    );
  }
  // A text just added has no words yet: its place shows, so it can be found and written in.
  if (content.blocks.length === 0 || (section && wordsOf(content).trim() === ""))
    return (
      <p className="grid min-h-16 flex-1 place-items-center rounded-md border border-dashed border-line px-3 py-2 text-center text-sm text-ink-muted">
        {section ? messages.reportSections.emptySection : messages.element.emptyText}
      </p>
    );
  const words = (block: TextContent["blocks"][number]) => <Pieces pieces={block.children} widgetId={widget.id} named={named} />;
  // The lines of a list one after another are one list.
  const groups: { type: TextContent["blocks"][number]["type"]; blocks: TextContent["blocks"] }[] = [];
  for (const block of content.blocks) {
    const last = groups.at(-1);
    if (last && last.type === block.type && (block.type === "bullet" || block.type === "number")) last.blocks.push(block);
    else groups.push({ type: block.type, blocks: [block] });
  }
  return groups.map(({ type, blocks }, index) => {
    if (type === "bullet" || type === "number") {
      const List = type === "bullet" ? "ul" : "ol";
      return (
        <List
          key={index}
          className={cn("space-y-1 break-words", type === "bullet" ? "list-disc" : "list-decimal", look.align === "center" || look.align === "end" ? "list-inside" : "ps-[1.5em]", sectionTextClass(look))}
          style={style}
        >
          {blocks.map((block, at) => (
            <li key={at}>{words(block)}</li>
          ))}
        </List>
      );
    }
    // A heading is one step larger than the body (owner request 2026-12-14).
    const heading = type === "heading";
    return (
      <p
        key={index}
        className={cn("break-words whitespace-pre-line", sectionTextClass(look))}
        style={heading ? { ...style, fontSize: `${look.size + 2}px`, fontWeight: look.bold ? 700 : 600 } : style}
      >
        {words(blocks[0])}
      </p>
    );
  });
}

/**
 * One element: the whole of a plain widget, or a part of a combined one. `api` is the widget with this
 * element's type and content, and `onSave` puts the element's new content in its place.
 */
function LiveElement({
  widget,
  api,
  named,
  part,
  editing = false,
  bare = false,
  onSave,
  onDone,
}: {
  widget: WidgetModel;
  api: ApiWidget;
  named: ReadonlySet<string>;
  /** Its place in a combined widget, where it takes the height it needs. Absent for a widget of one element. */
  part?: number;
  /** Its text is typed in place. */
  editing?: boolean;
  /** Alone on the page: its controls are in its menu (ElementTools). */
  bare?: boolean;
  onSave: (next: ElementContent) => void;
  onDone?: () => void;
}) {
  const views = useFigureViews((state) => state.views);
  const figures = figureViewOf(api, views);
  // Kept while its data is the same, so picking an element does not draw its chart again.
  const { type, content } = api;
  const designed = useMemo(() => designedWidget(widget, { type, content }, figures), [widget, type, content, figures]);
  const look = (api.content as { look?: ElementLook } | null)?.look ?? NO_LOOK;
  const chartLook = useMemo(() => chartLookOf(api.type === "chart" ? (api.content as ChartContent | null) : null), [api.type, api.content]);
  const Designed = designed ? DESIGNED[designed.content.type] : undefined;
  // Each chart and table of a combined widget has a calculation of its own (owner request 2026-12-24).
  const counted = useMemo(() => (part === undefined ? widget : elementWidget(widget, part)), [widget, part]);
  const placed = usePlaced(counted.id).view !== "values";
  const calculated = placed || computationOf(counted) !== undefined;
  // An element just added to a combined widget has no content until its job fills it, or when that job fails.
  if (!api.content)
    return (
      <p className="grid min-h-16 flex-1 place-items-center rounded-md border border-dashed border-line px-3 py-2 text-center text-sm text-ink-muted">
        {messages.element.noData}
      </p>
    );
  return (
    <ElementLookContext.Provider value={look}>
      {look.heading ? (
        <p data-part="heading" className="shrink-0 text-sm font-bold break-words text-ink-heading">
          {look.heading}
        </p>
      ) : null}
      {api.type === "narrative" ? (
        <LiveText
          widget={widget}
          content={api.content as TextContent}
          named={named}
          editing={editing}
          bare={bare}
          onSave={onSave}
          onDone={onDone}
        />
      ) : null}
      {!bare && (api.type === "chart" || api.type === "table") ? (
        <div className="flex flex-wrap items-start justify-between gap-1 empty:hidden">
          {/* A chart's style is changed in Properties only (owner request 2026-12-20). */}
          <StatisticsControls widget={counted} />
        </div>
      ) : null}
      {api.type === "kpi" && !bare ? <FigureViews api={api} view={figures} onSave={onSave} /> : null}
      {Designed && designed ? (
        // Each part keeps the room it needs, so nothing is drawn over the part below: a chart at least
        // its chart's height. A widget too small scrolls (the frame's content area) instead.
        <div className={cn("min-w-0", api.type === "chart" ? cn("flex-1", isCrowded((api.content as ChartContent).series) ? "min-h-72" : "min-h-48") : api.type === "kpi" && part === undefined && "flex-1", calculated && "min-h-fit")}>
          <StatisticsBody widget={counted}>
            <ChartLookContext.Provider value={chartLook}>
              <Designed widget={designed} />
            </ChartLookContext.Provider>
          </StatisticsBody>
        </div>
      ) : null}
      {api.type === "map" ? <LiveMap widget={widget} content={api.content as MapContent} /> : null}
      {api.type === "image" ? <LiveImage content={api.content as ImageContent} onSave={onSave} /> : null}
    </ElementLookContext.Provider>
  );
}

/** The combined content with one element's content changed. */
export const withElement = (content: CombinedContent, at: number, next: ElementContent): CombinedContent => ({
  elements: content.elements.map((element, index) => (index === at ? { ...element, content: next } : element)),
});

// The content of a widget the API made, once it has data. Until then the frame shows its plan and its state.
export function LiveWidgetBody({
  widget,
  editing = false,
  bare = false,
  onDone,
}: {
  widget: WidgetModel;
  editing?: boolean;
  bare?: boolean;
  onDone?: () => void;
}) {
  const claims = useLive((state) => state.report?.claims);
  const focus = useElementFocus((state) => state.focus);
  const pick = useElementFocus((state) => state.pick);
  // A number in the name of an indicator is part of the name, as the API counts it.
  const named = useMemo(() => inNames(Object.values(claims ?? {}).map((claim) => claim.indicator)), [claims]);
  if (!("api" in widget.content)) return null;
  const { api } = widget.content;
  // No data yet: the frame shows the proposed state or the progress instead.
  if (!api.content) return null;
  const count = api.verified;
  const combined = api.type === "combined" ? (api.content as CombinedContent) : null;
  // A widget that mixes indicators says what each element shows.
  const planned = api.plan?.elements ?? [];
  const mixes = planned.some((element) => element.indicator);
  const grows = (type: string) => ["chart", "map"].includes(type);
  return (
    <ElementDrop api={api} items={combined ? combined.elements : [{}]}>
    {/* A container, so what is inside sizes to the widget, not the screen (owner request 2026-12-14).
        In a small widget the parts keep their least heights, one under the other, and the widget scrolls. */}
    <div className={cn("@container flex flex-col gap-3", ["chart", "map", "image", "kpi", "combined"].includes(api.type) && "h-full")}>
      {combined ? (
        // Elements beside each other share a row (owner request 2026-12-20). A narrow widget puts them one under the other.
        rowsOf(combined.elements).map((row) => (
          <div
            key={row[0].at}
            className={cn("flex min-w-0 flex-col gap-3 @[16rem]:flex-row", row.some(({ item }) => grows(item.type)) && "flex-1")}
          >
            {row.map(({ item: element, at: index }) => (
              <div
                key={index}
                data-at={index}
                data-element={element.type}
                // A click picks the element, so Properties shows its own settings. The keyboard way is its
                // row in Properties (R-21). Picked, it has an outline and data-picked, not only a colour (R-20).
                data-picked={focus?.widgetId === widget.id && focus.at === index ? "" : undefined}
                onClick={() => pick(widget.id, index)}
                className={cn(
                  "flex min-w-0 flex-1 basis-0 flex-col gap-3 rounded-md",
                  // One under the other, a chart or a map takes all the height it needs, so it is never drawn
                  // over the element below it.
                  grows(element.type) && "min-h-48 shrink-0 basis-auto @[16rem]:shrink @[16rem]:basis-0",
                  focus?.widgetId === widget.id && focus.at === index && "outline-2 outline-offset-4 outline-chosen outline-dashed"
                )}
              >
                {mixes && element.type !== "image" && !(element.content as { look?: ElementLook } | null)?.look?.heading ? (
                  <p className="-mb-1.5 text-xs font-semibold break-words text-ink-muted">
                    {planned[index]?.indicator?.name ?? api.plan?.indicator.name}
                  </p>
                ) : null}
                <LiveElement
                  widget={widget}
                  api={{ ...api, type: element.type, content: element.content }}
                  named={named}
                  part={index}
                  editing={editing}
                  onDone={onDone}
                  onSave={(next) => change(api.id, { content: withElement(combined, index, next) })}
                />
              </div>
            ))}
          </div>
        ))
      ) : (
        // Its least height is what is in it, so the comment below never ends up under a map or a chart.
        <div data-at={0} className="flex min-w-0 flex-1 shrink-0 basis-auto flex-col gap-3">
          <LiveElement
            widget={widget}
            api={api}
            named={named}
            editing={editing}
            bare={bare}
            onDone={onDone}
            onSave={(next) => change(api.id, { content: next })}
          />
        </div>
      )}
      {api.insight && api.insight.children.length > 0 ? (
        // A long comment scrolls in its own box and takes no room from what is above it (owner request 2026-12-22).
        <div
          role="group"
          aria-label={m.insight}
          data-insight
          tabIndex={0}
          className={cn("nowheel max-h-25 shrink-0 overflow-y-auto text-sm break-words", !bare && "rounded-lg bg-tint px-3 py-2", FOCUS)}
        >
          <p>
            <Pieces pieces={api.insight.children} widgetId={api.id} named={named} />
          </p>
        </div>
      ) : null}
      {count && count.n < count.m ? (
        <p className="text-sm font-semibold text-error">{m.verifiedCount(count.n, count.m)}</p>
      ) : null}
    </div>
    </ElementDrop>
  );
}

/** What a single element offers: the styles of a chart, or how many figures show. `charts` false leaves
 *  the chart styles out, as in the element's menu: they are in Properties only (owner request 2026-12-20). */
export function ElementTools({ widget, charts = true }: { widget: WidgetModel; charts?: boolean }) {
  const views = useFigureViews((state) => state.views);
  if (!("api" in widget.content)) return null;
  const { api } = widget.content;
  const save = (next: ElementContent) => change(api.id, { content: next });
  if (api.type === "chart" && api.content && charts) return <ChartStyles content={api.content as ChartContent} onSave={save} />;
  if (api.type === "kpi" && api.content) return <FigureViews api={api} view={figureViewOf(api, views)} onSave={save} />;
  return null;
}

/** The words of a text, or of a text in a combined widget. */
export function TextEditor({ widgetId, content, onSave }: { widgetId: string; content: TextContent; onSave: (next: TextContent) => void }) {
  const id = useId();
  // What is typed stays as it is typed, such as a new line with nothing on it yet, until the text changes elsewhere.
  const [typed, setTyped] = useState<{ words: string; saved: string } | null>(null);
  const saved = wordsOf(content);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{m.text}</Label>
      <Textarea
        id={id}
        rows={7}
        value={typed?.saved === saved ? typed.words : saved}
        onChange={(event) => {
          const next = typedIn(event.target.value, widgetId, content);
          setTyped({ words: event.target.value, saved: wordsOf(next) });
          onSave(next);
        }}
      />
      <p className="text-xs text-muted-foreground">{m.numbersHint}</p>
    </div>
  );
}

export function AltEditor({ content, onSave }: { content: ImageContent; onSave: (next: ImageContent) => void }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{m.imageAlt}</Label>
      <Textarea
        id={id}
        rows={3}
        maxLength={500}
        value={content.alt}
        onChange={(event) => onSave({ ...content, alt: event.target.value })}
      />
      <p className="text-xs text-muted-foreground">{m.imageAltHint}</p>
      <div className="mt-2 grid gap-1.5">
        <span className="text-sm text-ink-muted">{messages.look.imageFit}</span>
        <Segmented
          label={messages.look.imageFit}
          options={(["contain", "cover"] as const).map((fit) => ({ value: fit, label: messages.look.fits[fit] }))}
          value={content.fit}
          onChange={(fit) => onSave({ ...content, fit })}
        />
      </div>
    </div>
  );
}

function InsightEditor({ api, onSave }: { api: ApiWidget; onSave: (next: ApiWidget["insight"]) => void }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{m.insight}</Label>
      <Textarea
        id={id}
        rows={3}
        value={textOf(api.insight?.children ?? [])}
        onChange={(event) => onSave({ children: piecesOf(event.target.value, savedMarks(api.id, "insight")) })}
      />
      <p className="text-xs text-muted-foreground">{m.numbersHint}</p>
    </div>
  );
}

// What the author may change besides the title: the text of a text widget, the insight of the others. A
// combined widget offers the texts and the pictures in it, and an insight when it has no text of its own.
export function LiveWidgetEditor({
  widget,
  onChange,
}: {
  widget: WidgetModel;
  onChange: (patch: WidgetPatch) => void;
}) {
  if (!("api" in widget.content)) return null;
  const { type: kind, api } = widget.content;
  if (!api.content) return null;
  const set = (next: Partial<ApiWidget>) => onChange({ content: { type: kind, api: { ...api, ...next } } });
  if (api.type === "narrative") {
    return <TextEditor widgetId={api.id} content={api.content as TextContent} onSave={(content) => set({ content })} />;
  }
  if (api.type === "image") return <AltEditor content={api.content as ImageContent} onSave={(content) => set({ content })} />;
  const insight = <InsightEditor api={api} onSave={(next) => set({ insight: next })} />;
  if (api.type !== "combined") return insight;
  const combined = api.content as CombinedContent;
  return (
    <div className="grid gap-4">
      {combined.elements.map((element, index) => {
        const save = (next: ElementContent) => set({ content: withElement(combined, index, next) });
        if (element.type === "narrative") {
          return <TextEditor key={index} widgetId={api.id} content={element.content as TextContent} onSave={save} />;
        }
        return element.type === "image" ? <AltEditor key={index} content={element.content as ImageContent} onSave={save} /> : null;
      })}
      {combined.elements.some((element) => element.type === "narrative") ? null : insight}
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
  const from = useLive((state) => state.claimWidget);
  const claimId = pressed && from === widget?.id ? pressed : own[0]?.claim;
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
  const unsaved = useLive((state) => state.unsaved);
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
        {unsaved ? (
          <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-border bg-card py-2 ps-4 pe-2 text-sm shadow-md">
            <CloudOff aria-hidden className="size-4 shrink-0" />
            {m.unsaved}
            <Button type="button" variant="outline" size="sm" className={FOCUS} onClick={saveNow}>
              {m.saveNow}
            </Button>
          </div>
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
