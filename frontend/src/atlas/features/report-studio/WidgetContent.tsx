import { Fragment, type ReactNode } from "react";
import { ArrowUpRight, CircleAlert, Info, LoaderCircle, RefreshCw } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";

import type { StudioContent } from "@/atlas/domain/studio-widget";
import { StudioGraphic, StudioWidgetBody } from "@/atlas/features/widgets/studio-widget";
import { LiveDataChart } from "@/atlas/live/LiveDataChart";
import type { ApiReport, ApiWidget, ChartContent, KpiContent, Mark, Piece, SeriesChartContent, TableContent, TextContent } from "@/atlas/services/types";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { StaticChartsContext } from "@/components/ui/charts/static-charts";

import { widgetIcons } from "./InsertLibrary";
import { usesSeparateText } from "./layout";
import { StudioButton } from "./StudioChrome";
import { linesOf, textStyle } from "./rich-text";
import { keyFigureTable, seriesObservations, seriesTable, sourceLinks, type SourceLink } from "./widget-data";
import { widgetGraphic } from "./report-graphics";
import styles from "./studio.module.css";

const colors = ["#0077a8", "#8b501d", "#227e66", "#6e50a7", "#b04453", "#40618a"];

function Figure({ value }: { value: Mark }) {
  return <span className={styles.figure} data-unverified={!value.verified || undefined}>{value.display}</span>;
}

function Pieces({ pieces }: { pieces: Piece[] }) {
  return <>{pieces.map((piece, index) => {
    const node = "text" in piece ? piece.text : <Figure value={piece} />;
    return piece.style ? <span key={index} style={textStyle(piece.style)}>{node}</span> : <Fragment key={index}>{node}</Fragment>;
  })}</>;
}

function TextReport({ content }: { content: TextContent }) {
  return content.blocks.map(({ type, children, align }, index) => {
    const text = <Pieces pieces={children} />;
    const style = { textAlign: align };
    if (type === "rule") return <hr key={index} className={styles.widgetRule} />;
    if (type === "heading" || type === "heading1") return <h2 className={styles.widgetHeading} key={index} style={style}>{text}</h2>;
    if (type === "heading2") return <h3 className={styles.widgetSubheading} key={index} style={style}>{text}</h3>;
    if (type === "quote") return <blockquote key={index} style={style}>{text}</blockquote>;
    if (type === "bullets" || type === "numbered") {
      const Tag = type === "bullets" ? "ul" : "ol";
      return <Tag key={index} style={style}>{linesOf(children).map((line, at) =>
        <li key={at}><Pieces pieces={line} /></li>)}</Tag>;
    }
    return <p className={styles.reportText} key={index} style={style}>{text}</p>;
  });
}

export function ResultTable({ content, scrollable = true }: { content: TableContent; scrollable?: boolean }) {
  return <div className={scrollable ? styles.tableScroll : undefined}
    tabIndex={scrollable ? 0 : undefined} role={scrollable ? "region" : undefined} aria-label={scrollable ? "Data table" : undefined}>
    <table className={styles.resultTable}>
      <thead><tr>{content.columns.map(({ key, label }) => <th key={key} scope="col">{label}</th>)}</tr></thead>
      <tbody>{content.rows.map((row, index) => <tr key={index}>{content.columns.map(({ key }) => {
        const value = row[key];
        return <td key={key}>{value && typeof value === "object" ? <Figure value={value} /> : value}</td>;
      })}</tr>)}</tbody>
    </table>
  </div>;
}

function chartValue(value: number) {
  return Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function SeriesChart({ content, label, showEvidence, interactive }: {
  content: SeriesChartContent; label: string; showEvidence: boolean; interactive: boolean;
}) {
  const observations = seriesObservations(content);
  const series = observations.series.map((line, index) => ({ ...line, color: colors[index % colors.length] }));
  const data = observations.periods.map((period) => ({
    period, ...Object.fromEntries(series.map(({ key, values }) => [key, values.get(period)?.y ?? null])),
  }));
  const config: ChartConfig = Object.fromEntries(series.map(({ key, name, color }) => [key, { label: name, color }]));
  const Type = content.chart_type === "bar" ? BarChart : content.chart_type === "area" ? AreaChart : LineChart;
  return <>
    {content.y.unit && <p className={styles.chartUnit}>{content.y.unit}</p>}
    <ChartContainer config={config} className={styles.chart} role="group" aria-label={label}>
      <Type accessibilityLayer={interactive} data={data} margin={{ left: -6, right: 16, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#dce5ee" />
        <XAxis dataKey="period" axisLine={false} tickLine={false} tickMargin={8} />
        <YAxis axisLine={false} tickLine={false} width={51} tickFormatter={chartValue} />
        {interactive && <Tooltip formatter={(value, name, item) => {
          const seriesName = String(name);
          const info = series.find(({ key }) => key === seriesName);
          return [info?.values.get(String(item.payload?.period))?.display ?? value, info?.name ?? seriesName];
        }} />}
        {series.map(({ key, color }) => content.chart_type === "bar"
          ? <Bar key={key} dataKey={key} fill={color} radius={[2, 2, 0, 0]} isAnimationActive={false} />
          : content.chart_type === "area" ? <Area key={key} dataKey={key} stroke={color} fill={color} fillOpacity={0.15} isAnimationActive={false} />
            : <Line key={key} dataKey={key} stroke={color} strokeWidth={2.2} dot={{ r: 2.8 }} isAnimationActive={false} />)}
      </Type>
    </ChartContainer>
    <div className={styles.legend}>{series.map(({ key, name, color }) =>
      <span key={key}><i style={{ backgroundColor: color }} />{name}</span>)}</div>
    {showEvidence && <details className={styles.chartDetails}><summary>View data</summary>
      <ResultTable content={seriesTable(observations)} />
    </details>}
  </>;
}

function KeyFigures({ content, title, partial, interactive, children }: {
  content: KpiContent; title: string; partial: boolean; interactive: boolean; children?: ReactNode;
}) {
  const DetailsIcon = partial ? CircleAlert : Info;
  return <>
    <div className={styles.keyFigures}>
      {content.items.map(({ label, value, unit }) =>
        <div key={value.claim} title={interactive ? label : undefined}>
          <strong><span className="sr-only">{label}: </span><Figure value={value} /></strong>
          {unit && <small>{unit}</small>}
        </div>)}
    </div>
    {children && <details className={`${styles.keyFigureDetails} nodrag nopan`}>
      <summary className={styles.iconButton} title={partial ? "Some data is missing" : "View data and source"}
        aria-label={`${partial ? "Some data is missing. " : ""}View data and source for ${title}`}>
        <DetailsIcon size={16} aria-hidden />
      </summary>
      <ResultTable content={keyFigureTable(content)} />
      {children}
    </details>}
  </>;
}

function Result({ widget, showEvidence, interactive }: { widget: ApiWidget; showEvidence: boolean; interactive: boolean }) {
  if (widget.type === "narrative") return <TextReport content={widget.content as TextContent} />;
  if (widget.type === "table") return <ResultTable content={widget.content as TableContent} scrollable={interactive} />;
  if (widget.type === "studio") {
    const content = widget.content as StudioContent;
    if (content.kind === "container") return null;
    return <StaticChartsContext.Provider value={true}>
      <StudioWidgetBody widget={{ id: widget.id, title: widget.title, content: { kind: content.kind, api: widget },
        position: { x: 0, y: 0 }, size: widget.width, description: "", citation: "", isSample: false, hidden: false }} />
    </StaticChartsContext.Provider>;
  }
  const content = widget.content as ChartContent;
  return "series" in content ? <SeriesChart content={content} label={widget.title} showEvidence={showEvidence} interactive={interactive} /> :
    <LiveDataChart content={content} label={widget.title} showEvidence={showEvidence} interactive={interactive}
      figure={(mark) => <Figure value={mark} />} />;
}

function Citation({ widget, claims, links }: {
  widget: ApiWidget; claims: ApiReport["claims"]; links?: SourceLink[];
}) {
  const sources = links ?? sourceLinks(widget, claims);
  if (!widget.source_line && !sources.length) return null;
  return <div className={styles.citation}>
    {widget.source_line && <span>{widget.source_line}</span>}
    {sources.map(({ url, label }) => <a key={url} href={url} rel="noreferrer" target="_blank">{label}<ArrowUpRight size={12} /></a>)}
  </div>;
}

export type WidgetSurface = "editor" | "document" | "reader";

export function WidgetContent({ widget, claims, links, running, surface = "reader", onRetry }: {
  widget: ApiWidget; claims: ApiReport["claims"]; links?: SourceLink[];
  running?: boolean; surface?: WidgetSurface; onRetry?: () => void;
}) {
  const Icon = widgetIcons[widget.type];
  const dataWidget = usesSeparateText(widget);
  const showEvidence = surface === "reader";
  const interactive = surface !== "document";
  if (!interactive && (!widget.content || widget.state === "failed" || widget.state === "generating")) return null;
  const graphic = widgetGraphic(widget);
  if (graphic) return <StudioGraphic content={graphic} fitBox />;
  if (running || widget.state === "generating") return <div className={styles.widgetPlaceholder} role="status">
    {dataWidget ? <>
      <LoaderCircle size={24} className="motion-safe:animate-spin" aria-hidden />
      <span className="sr-only">Retrieving Data360 data</span>
    </> : <span className={styles.running}>{widget.type === "narrative" ? "Drafting text" : "Retrieving Data360 data"}</span>}
  </div>;
  if (widget.state === "failed") return showEvidence || !dataWidget ? <div className={styles.widgetError}>
    <CircleAlert size={17} aria-hidden /><div><strong>Data unavailable</strong><p>{widget.failure?.reason ?? "The widget could not load."}</p>
      {onRetry && <StudioButton icon={RefreshCw} onClick={onRetry}>Retry widget</StudioButton>}
    </div>
  </div> : <div className={styles.widgetPlaceholder}>
    <CircleAlert size={24} aria-hidden /><span className="sr-only">Data unavailable. See Properties for details.</span>
  </div>;
  if (!widget.content) return <div className={styles.widgetPlaceholder}>
    <Icon size={26} strokeWidth={1.4} aria-hidden />
    <span className={dataWidget ? "sr-only" : undefined}>
      {widget.type === "narrative" ? "Text will appear after generation" : "Data will appear after generation"}
    </span>
  </div>;
  const partial = "partial_data" in widget.content && widget.content.partial_data === true;
  const dataDetails = showEvidence ? <>
    {partial && <p className={styles.dataNote}>Data is missing for part of the selected geography or period.</p>}
    <Citation widget={widget} claims={claims} links={links} />
  </> : null;
  if (widget.type === "kpi") return <div className={styles.widgetResult}>
    <KeyFigures content={widget.content as KpiContent} title={widget.title} partial={partial} interactive={interactive}>{dataDetails}</KeyFigures>
  </div>;
  return <div className={styles.widgetResult} data-document-chart={surface === "document" && widget.type === "chart" || undefined}>
    {showEvidence && !dataWidget && widget.insight?.children.length ? <p className={styles.finding}><Pieces pieces={widget.insight.children} /></p> : null}
    <Result widget={widget} showEvidence={showEvidence} interactive={interactive} />
    {dataDetails}
  </div>;
}
