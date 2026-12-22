import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Check, CircleAlert } from "lucide-react";
import { cn } from "cn";

import type { WidgetKind, WidgetModel } from "@/development-dataworkbench/domain/widget";
import { resolvedSectionStyle } from "@/development-dataworkbench/domain/widget-sections";
import { sectionTextClass, sectionTextStyle } from "@/development-dataworkbench/features/widget-shell/section-style";
import { BarWidgetBody } from "@/development-dataworkbench/features/widgets/bar-widget";
import { LineWidgetBody } from "@/development-dataworkbench/features/widgets/line-widget";
import { MapWidgetBody } from "@/development-dataworkbench/features/widgets/map-widget";
import { PieWidgetBody } from "@/development-dataworkbench/features/widgets/pie-widget";
import { ScatterWidgetBody } from "@/development-dataworkbench/features/widgets/scatter-widget";
import { StatWidgetBody } from "@/development-dataworkbench/features/widgets/stat-widget";
import { StatsWidgetBody } from "@/development-dataworkbench/features/widgets/stats-widget";
import { TableWidgetBody } from "@/development-dataworkbench/features/widgets/table-widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiWidget, ImageContent, MapContent, Mark, Piece, TextContent } from "@/development-dataworkbench/services";

import { designedWidget, figureViewOf, type FigureView } from "./designs";
import { useViewerHost } from "./host";
import { isMark, typedNumbers } from "./text";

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

// A number as the API gives it. A verified one opens its claim, where the product shows evidence.
function Figure({ mark, widgetId }: { mark: Mark; widgetId: string }) {
  const { openClaim } = useViewerHost();
  if (!mark.verified) return <Unchecked>{mark.display}</Unchecked>;
  if (!openClaim) return <span className="whitespace-nowrap tabular-nums">{mark.display}</span>;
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

export function Pieces({ pieces, widgetId, named }: { pieces: Piece[]; widgetId: string; named: ReadonlySet<string> }) {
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

// A picture the author chose. Its bytes come from the product the viewer is in. `children` are the editor's
// own controls: with none, a picture that was never chosen says so.
function ImageView({ content, children }: { content: ImageContent; children?: ReactNode }) {
  const { loadImage } = useViewerHost();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!content.image_id) return;
    let made: string | null = null;
    let gone = false;
    loadImage(content.image_id).then(
      (blob) => {
        if (gone) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      },
      () => {
        if (!gone) setFailed(true);
      }
    );
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
      setUrl(null);
      setFailed(false);
    };
  }, [content.image_id, loadImage]);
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
      {children ?? (!content.image_id ? <p className="text-sm text-ink-muted">{m.imageNone}</p> : null)}
      {failed ? (
        <p role="alert" className="text-sm text-error">
          {m.imageMissing}
        </p>
      ) : null}
    </div>
  );
}

/** The words of a text, in the formatting chosen for it. */
function TextView({ widget, content, named }: { widget: WidgetModel; content: TextContent; named: ReadonlySet<string> }) {
  const look = resolvedSectionStyle(widget.sections, "content");
  const style = sectionTextStyle("content", look);
  // A text just added has no words yet: its place shows, so it can be found and written in.
  if (content.blocks.length === 0)
    return (
      <p className="grid min-h-16 flex-1 place-items-center rounded-md border border-dashed border-line px-3 py-2 text-center text-sm text-ink-muted">
        {messages.element.emptyText}
      </p>
    );
  return content.blocks.map((block, index) => {
    // A heading is one step larger than the body (owner request 2026-12-14).
    const heading = block.type === "heading";
    return (
      <p
        key={index}
        className={cn("break-words whitespace-pre-line", sectionTextClass(look))}
        style={heading ? { ...style, fontSize: `${look.size + 2}px`, fontWeight: look.bold ? 700 : 600 } : style}
      >
        <Pieces pieces={block.children} widgetId={widget.id} named={named} />
      </p>
    );
  });
}

/** One element as the viewer draws it: the whole of a plain widget, or a part of a combined one. */
export interface ElementPart {
  widget: WidgetModel;
  /** The widget with this element's type and content. */
  api: ApiWidget;
  /** The numbers that are part of an indicator's name. */
  named: ReadonlySet<string>;
  /** Its place in a combined widget, where it takes the height it needs. Null for a plain widget. */
  at: number | null;
  /** Alone on the page, with no card. */
  bare: boolean;
}

export function ElementView({
  widget,
  api,
  named,
  at,
  figures = figureViewOf(api, {}),
  wrap = (chart) => chart,
  imageControls,
}: ElementPart & {
  /** How many figures show, when the widget itself does not say. */
  figures?: FigureView;
  /** Puts something round the chart, figures or table, such as the editor's statistics. */
  wrap?: (chart: ReactNode) => ReactNode;
  /** Under a picture, such as the editor's upload button. */
  imageControls?: ReactNode;
}) {
  const part = at !== null;
  const designed = designedWidget(widget, api, figures);
  const Designed = designed ? DESIGNED[designed.content.kind] : undefined;
  return (
    <>
      {api.type === "narrative" ? <TextView widget={widget} content={api.content as TextContent} named={named} /> : null}
      {Designed && designed ? (
        // Each part keeps the room it needs, so nothing is drawn over the part below: a chart at least
        // its chart's height. A widget too small scrolls (the frame's content area) instead.
        <div className={cn("min-w-0", api.type === "chart" ? "min-h-48 flex-1" : api.type === "kpi" && !part && "flex-1")}>
          {wrap(<Designed widget={designed} />)}
        </div>
      ) : null}
      {api.type === "map" ? <LiveMap widget={widget} content={api.content as MapContent} /> : null}
      {api.type === "image" ? <ImageView content={api.content as ImageContent}>{imageControls}</ImageView> : null}
    </>
  );
}
