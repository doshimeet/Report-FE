import { Fragment, useEffect, useId, useMemo, useState } from "react";
import { Check, CircleAlert, Clock, X } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { cn } from "cn";

import type { EvidenceRecord } from "@/atlas/domain/evidence";
import type { WidgetModel, WidgetPatch } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import type { ApiWidget, ChartContent, KpiContent, Mark, Piece, TableContent, TextContent } from "@/atlas/services";
import { useEvidenceStore } from "@/atlas/state/evidence-store";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { ChartDataTable } from "@/components/ui/charts/chart-data-table";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { LIVE, change, evidenceOf, marksOf, openClaim, savedMarks, useLive } from "./backend";
import { inNames, isMark, piecesOf, textOf, typedNumbers } from "./text";

const m = messages.live;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";
// The chart colours of the PDF, in its order, so a series has one colour on screen and on paper.
const SERIES = Array.from({ length: 9 }, (_, index) => `var(--series-${index + 1})`);
// Axis labels of a million or more are shortened, so that they fit beside the chart.
const SHORT = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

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

function Chart({ api, content, label }: { api: ApiWidget; content: ChartContent; label: string }) {
  const editable = useLive((state) => state.report?.status === "draft");
  const years = [...new Set(content.series.flatMap((series) => series.points.map((point) => point.x)))].sort();
  const data = years.map((x) => ({
    x,
    ...Object.fromEntries(
      content.series.map((series, index) => [`s${index}`, series.points.find((point) => point.x === x)?.y])
    ),
  }));
  const config: ChartConfig = Object.fromEntries(
    content.series.map((series, index) => [
      `s${index}`,
      { label: series.name, color: SERIES[index % SERIES.length] },
    ])
  );
  const bars = content.chart_type === "bar";
  const frame = (
    <>
      <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 3" />
      <XAxis dataKey="x" tickLine={false} axisLine={false} tickMargin={8} />
      <YAxis
        tickLine={false}
        axisLine={false}
        width={60}
        domain={bars ? [0, "auto"] : ["auto", "auto"]}
        tickFormatter={(value: number) =>
          Math.abs(value) >= 1e6 ? SHORT.format(value) : value.toLocaleString("en-US")
        }
      />
      <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
    </>
  );
  return (
    <div className="flex h-full min-h-48 flex-col gap-2">
      {editable && content.allowed_chart_types.length > 1 ? (
        <div role="group" aria-label={m.chartType} data-print-hide className="flex gap-1 self-end">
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
      ) : null}
      <ChartContainer config={config} role="group" aria-label={label} className="aspect-auto min-h-0 w-full flex-1">
        {bars ? (
          <BarChart data={data} accessibilityLayer>
            {frame}
            {content.series.map((_, index) => (
              <Bar key={index} dataKey={`s${index}`} fill={`var(--color-s${index})`} radius={3} />
            ))}
          </BarChart>
        ) : (
          <LineChart data={data} accessibilityLayer>
            {frame}
            {content.series.map((_, index) => (
              <Line
                key={index}
                dataKey={`s${index}`}
                stroke={`var(--color-s${index})`}
                strokeWidth={2}
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        )}
      </ChartContainer>
      <p className="text-xs text-muted-foreground">
        {content.series.map((series, index) => (
          <Fragment key={series.name}>
            {index > 0 ? ", " : null}
            <span className="font-semibold" style={{ color: SERIES[index % SERIES.length] }}>
              {series.name}
            </span>
          </Fragment>
        ))}
        {`. ${content.y.title}`}
      </p>
      <ChartDataTable
        caption={messages.charts.tableCaption(label)}
        headers={[messages.charts.categoryHeader, ...content.series.map((series) => series.name)]}
        rows={years.map((x) => [
          x,
          ...content.series.map((series) => series.points.find((point) => point.x === x)?.display ?? ""),
        ])}
      />
    </div>
  );
}

function Table({ content, widgetId }: { content: TableContent; widgetId: string }) {
  const cell = "border-b border-line px-2 py-1.5";
  return (
    <table className="w-full text-sm">
      <thead>
        <tr>
          {content.columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={cn(cell, "font-semibold text-ink-heading", column.key === "value" ? "text-end" : "text-start")}
            >
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {content.rows.map((row, index) => (
          <tr key={index}>
            {content.columns.map((column) => {
              const value = row[column.key];
              return (
                <td key={column.key} className={cn(cell, typeof value === "object" && "text-end")}>
                  {typeof value === "object" ? <Figure mark={value} widgetId={widgetId} /> : value}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// The content of a widget the API made, once it has data. Until then the frame shows its plan and its state.
export function LiveWidgetBody({ widget }: { widget: WidgetModel }) {
  const claims = useLive((state) => state.report?.claims);
  // A number in the name of an indicator is part of the name, as the API counts it.
  const named = useMemo(() => inNames(Object.values(claims ?? {}).map((claim) => claim.indicator)), [claims]);
  if (!("api" in widget.content)) return null;
  const { api } = widget.content;
  // No data yet: the frame shows the proposed state or the progress instead.
  if (!api.content) return null;
  const count = api.verified;
  return (
    <div className={cn("flex flex-col gap-3", api.type === "chart" && "h-full")}>
      {api.type === "narrative"
        ? (api.content as TextContent).blocks.map((block, index) => (
            <p key={index} className={block.type === "heading" ? "text-lg font-semibold" : "text-base"}>
              <Pieces pieces={block.children} widgetId={api.id} named={named} />
            </p>
          ))
        : null}
      {api.type === "kpi"
        ? (api.content as KpiContent).items.map((item) => (
            <div key={item.label}>
              <p className="text-sm text-ink-muted">{item.label}</p>
              <p
                className={cn(
                  "leading-tight font-bold text-ink-heading",
                  item.value.display.length > 10 ? "text-2xl" : "text-4xl"
                )}
              >
                <Figure mark={item.value} widgetId={api.id} />
              </p>
              <p className="text-sm text-ink-muted">{item.unit}</p>
            </div>
          ))
        : null}
      {api.type === "chart" ? (
        <div className="min-h-0 flex-1">
          <Chart api={api} content={api.content as ChartContent} label={widget.title || messages.widget.untitled} />
        </div>
      ) : null}
      {api.type === "table" ? <Table content={api.content as TableContent} widgetId={api.id} /> : null}
      {api.insight && api.insight.children.length > 0 ? (
        <p className="rounded-lg bg-tint px-3 py-2 text-sm">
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
