import { Fragment, type ReactNode } from "react";
import { ArrowUpRight, CircleAlert, RefreshCw } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";

import { safeLink, type StudioContent } from "@/atlas/domain/studio-widget";
import { StudioWidgetBody } from "@/atlas/features/widgets/studio-widget";
import { LiveDataChart } from "@/atlas/live/LiveDataChart";
import type { ApiReport, ApiWidget, ChartContent, KpiContent, Mark, Piece, SeriesChartContent, TableContent, TextContent } from "@/atlas/services/types";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { StaticChartsContext } from "@/components/ui/charts/static-charts";

import { widgetIcons } from "./InsertLibrary";
import { StudioButton } from "./StudioChrome";
import { linesOf, textStyle } from "./rich-text";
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

function ResultTable({ content }: { content: TableContent }) {
  return <div className={styles.tableScroll} tabIndex={0} aria-label="Data table">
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

function SeriesChart({ content, label }: { content: SeriesChartContent; label: string }) {
  const periods = [...new Set(content.series.flatMap(({ points }) => points.map(({ x }) => x)))].sort();
  const series = content.series.map(({ name, points }, index) => ({
    name, index, byPeriod: new Map(points.map((point) => [point.x, point])), color: colors[index % colors.length],
  }));
  const data = periods.map((period) => ({
    period, ...Object.fromEntries(series.map(({ index, byPeriod }) => [`s${index}`, byPeriod.get(period)?.y ?? null])),
  }));
  const config: ChartConfig = Object.fromEntries(series.map(({ index, name, color }) => [`s${index}`, { label: name, color }]));
  const Type = content.chart_type === "bar" ? BarChart : content.chart_type === "area" ? AreaChart : LineChart;
  return <>
    {content.y.unit && <p className={styles.chartUnit}>{content.y.unit}</p>}
    <ChartContainer config={config} className={styles.chart} role="group" aria-label={label}>
      <Type accessibilityLayer data={data} margin={{ left: -6, right: 16, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#dce5ee" />
        <XAxis dataKey="period" axisLine={false} tickLine={false} tickMargin={8} />
        <YAxis axisLine={false} tickLine={false} width={51} tickFormatter={chartValue} />
        <Tooltip formatter={(value, name, item) => {
          const seriesName = String(name);
          const info = series.find(({ index }) => `s${index}` === seriesName);
          return [info?.byPeriod.get(String(item.payload?.period))?.display ?? value, info?.name ?? seriesName];
        }} />
        {series.map(({ index, color }) => content.chart_type === "bar"
          ? <Bar key={index} dataKey={`s${index}`} fill={color} radius={[2, 2, 0, 0]} isAnimationActive={false} />
          : content.chart_type === "area" ? <Area key={index} dataKey={`s${index}`} stroke={color} fill={color} fillOpacity={0.15} isAnimationActive={false} />
            : <Line key={index} dataKey={`s${index}`} stroke={color} strokeWidth={2.2} dot={{ r: 2.8 }} isAnimationActive={false} />)}
      </Type>
    </ChartContainer>
    <div className={styles.legend}>{series.map(({ name, color, index }) =>
      <span key={index}><i style={{ backgroundColor: color }} />{name}</span>)}</div>
    <details className={styles.chartDetails}><summary>View data</summary>
      <ResultTable content={{
        columns: [{ key: "period", label: "Period" }, ...series.map(({ index, name }) => ({ key: `s${index}`, label: name }))],
        rows: periods.map((period) => ({
          period, ...Object.fromEntries(series.map(({ index, byPeriod }) => [`s${index}`, byPeriod.get(period) ?? "—"])),
        })),
      }} />
    </details>
  </>;
}

function Result({ widget }: { widget: ApiWidget }) {
  if (widget.type === "narrative") return <TextReport content={widget.content as TextContent} />;
  if (widget.type === "kpi") return <div className={styles.keyFigures}>
    {(widget.content as KpiContent).items.map(({ label, value, unit }) =>
      <div key={label}><strong><Figure value={value} /></strong><span>{label}</span><small>{unit}</small></div>)}
  </div>;
  if (widget.type === "table") return <ResultTable content={widget.content as TableContent} />;
  if (widget.type === "studio") {
    const content = widget.content as StudioContent;
    if (content.kind === "container") return null;
    return <StaticChartsContext.Provider value={true}>
      <StudioWidgetBody widget={{ id: widget.id, title: widget.title, content: { kind: content.kind, api: widget },
        position: { x: 0, y: 0 }, size: widget.width, description: "", citation: "", isSample: false, hidden: false }} />
    </StaticChartsContext.Provider>;
  }
  const content = widget.content as ChartContent;
  return "series" in content ? <SeriesChart content={content} label={widget.title} /> :
    <LiveDataChart content={content} label={widget.title} figure={(mark) => <Figure value={mark} />} />;
}

function claimIds(value: unknown, ids = new Set<string>()) {
  if (Array.isArray(value)) value.forEach((item) => claimIds(item, ids));
  else if (value && typeof value === "object") {
    if ("claim" in value && typeof value.claim === "string") ids.add(value.claim);
    else Object.values(value).forEach((item) => claimIds(item, ids));
  }
  return ids;
}

function Citation({ widget, claims, links }: {
  widget: ApiWidget; claims: ApiReport["claims"]; links?: { label: string; url: string }[];
}) {
  const sources = links ?? [...new Map([...claimIds([widget.content, widget.insight])].flatMap((id) => {
    const claim = claims[id];
    const url = safeLink(claim?.evidence_url ?? undefined);
    return url ? [[url, { url, label: claim.dataset || claim.source || "Data360" }]] as const : [];
  })).values()];
  if (!widget.source_line && !sources.length) return null;
  return <div className={styles.citation}>
    {widget.source_line && <span>{widget.source_line}</span>}
    {sources.map(({ url, label }) => <a key={url} href={url} rel="noreferrer" target="_blank">{label}<ArrowUpRight size={12} /></a>)}
  </div>;
}

export function WidgetContent({ widget, claims, links, running, onRetry }: {
  widget: ApiWidget; claims: ApiReport["claims"]; links?: { label: string; url: string }[];
  running?: boolean; onRetry?: () => void;
}) {
  const Icon = widgetIcons[widget.type];
  if (running || widget.state === "generating") return <div className={styles.widgetPlaceholder} role="status">
    <span className={styles.running}>{widget.type === "narrative" ? "Drafting text" : "Retrieving Data360 data"}</span>
  </div>;
  if (widget.state === "failed") return <div className={styles.widgetError}>
    <CircleAlert size={17} /><div><strong>Data unavailable</strong><p>{widget.failure?.reason ?? "The widget could not load."}</p>
      {onRetry && <StudioButton icon={RefreshCw} onClick={onRetry}>Retry widget</StudioButton>}</div>
  </div>;
  if (!widget.content) return <div className={styles.widgetPlaceholder}>
    <Icon size={26} strokeWidth={1.4} />
    <span>{widget.type === "narrative" ? "Text will appear after generation" : "Data will appear after generation"}</span>
  </div>;
  return <div className={styles.widgetResult}>
    {widget.insight?.children.length ? <p className={styles.finding}><Pieces pieces={widget.insight.children} /></p> : null}
    <Result widget={widget} />
    {"partial_data" in widget.content && widget.content.partial_data === true &&
      <p className={styles.dataNote}>Data is missing for part of the selected geography or period.</p>}
    <Citation widget={widget} claims={claims} links={links} />
  </div>;
}
