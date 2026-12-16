import { ArrowUpRight, CircleAlert, RefreshCw } from "lucide-react";

import type { ApiReport, ApiWidget } from "@/atlas/services/types";

import { StudioButton } from "./StudioChrome";
import { ResultTable } from "./WidgetContent";
import { usesSeparateText } from "./layout";
import { missingData, sourceLinks, widgetClaims, widgetTable } from "./widget-data";
import styles from "./studio.module.css";

export function InspectorEvidence({ report, widget, changeIndicator, retry, running }: {
  report: ApiReport; widget: ApiWidget; changeIndicator?: (index: number) => void; retry?: () => void; running?: boolean;
}) {
  const plan = widget.plan;
  const dataWidget = usesSeparateText(widget);
  const period = plan?.period ?? report.intake.period;
  const indicators = report.intake.indicators;
  const index = indicators.findIndex(({ id, database, source }) =>
    plan?.indicator.id === id && plan.indicator.database === database &&
    (plan.indicator.source ?? "data360") === (source ?? "data360"));
  const claims = widgetClaims(widget, report.claims);
  const datasets = [...new Set(claims.map(({ dataset }) => dataset).filter(Boolean))];
  const providers = [...new Set(claims.map(({ source }) => source).filter(Boolean))];
  const links = sourceLinks(widget, report.claims);
  const table = widgetTable(widget);
  const missing = missingData(widget);
  if (!dataWidget && !claims.length && !widget.source_line) return null;
  return <>
    {dataWidget && <section className={styles.inspectBlock} aria-label="Data">
      <h3>Data</h3>
      {changeIndicator && indicators.length > 1 && <label className={styles.field}>
        Indicator
        <select value={index} onChange={(event) => changeIndicator(Number(event.target.value))}>
          {index < 0 && <option value={-1} disabled>Choose an indicator</option>}
          {indicators.map(({ id, database, source }, at) => {
            const name = report.pages.flatMap(({ widgets }) => widgets).find(({ plan }) =>
              plan?.indicator.id === id && plan.indicator.database === database &&
              (plan.indicator.source ?? "data360") === (source ?? "data360"))?.plan?.indicator.name;
            return <option key={`${source ?? "data360"}/${database}/${id}`} value={at}>{name ?? id}</option>;
          })}
        </select>
      </label>}
      <dl className={styles.dataDetails}>
        {plan?.indicator.name && <><dt>Indicator</dt><dd>{plan.indicator.name}</dd></>}
        {Boolean(plan?.additional_indicators?.length) && <><dt>Other indicators</dt>
          <dd>{plan?.additional_indicators?.map(({ name, id }) => name ?? id).join(", ")}</dd></>}
        <dt>Geography</dt><dd>{(plan?.economies ?? report.intake.economies).join(", ")}</dd>
        <dt>Period</dt><dd>{period.from === period.to ? period.from : `${period.from} to ${period.to}`}</dd>
        {plan?.unit && <><dt>Unit</dt><dd>{plan.unit}</dd></>}
      </dl>
      {running || widget.state === "generating" ? <p className={styles.running} role="status">Retrieving data</p>
        : widget.state === "failed" ? <div className={styles.inspectDataError}>
          <p className={styles.error}><CircleAlert size={15} aria-hidden />{widget.failure?.reason ?? "Data could not load."}</p>
          {retry && widget.failure?.retryable !== false && <StudioButton icon={RefreshCw} onClick={retry}>Retry data</StudioButton>}
        </div> : table ? <>
          {missing && <p className={styles.dataNote}>{missing}</p>}
          <details className={styles.inspectDisclosure}>
            <summary>View values <span>{table.rows.length}</span></summary>
            <ResultTable content={table} />
          </details>
        </> : <p className={styles.quiet}>Values appear after generation.</p>}
    </section>}
    <section className={styles.inspectBlock} aria-label="Source">
      <h3>Source</h3>
      <dl className={styles.dataDetails}>
        <dt>Provider</dt><dd>{providers.join(", ") || (!plan?.indicator.source || plan.indicator.source === "data360" ? "Data360" : plan.indicator.source)}</dd>
        <dt>Dataset</dt><dd>{datasets.join(", ") || plan?.indicator.database || "Available after generation"}</dd>
      </dl>
      {widget.source_line && <p className={styles.sourceNote}>{widget.source_line}</p>}
      {links.length > 0 && <ul className={styles.sourceLinks}>
        {links.map(({ url, label }) => <li key={url}><a href={url} target="_blank" rel="noreferrer">
          {label}<ArrowUpRight size={12} aria-hidden />
        </a></li>)}
      </ul>}
      {plan?.query && <details className={styles.inspectDisclosure}>
        <summary>Saved query</summary>
        <pre>{JSON.stringify(plan.query, null, 2)}</pre>
      </details>}
    </section>
  </>;
}

export function ReportSources({ widgets, claims, select }: {
  widgets: ApiWidget[]; claims: ApiReport["claims"]; select: (id: string) => void;
}) {
  const datasets = new Map<string, Map<string, string>>();
  for (const widget of widgets) {
    for (const { dataset, source } of widgetClaims(widget, claims)) {
      const name = dataset || source;
      if (!name) continue;
      const entries = datasets.get(name) ?? new Map();
      entries.set(widget.id, widget.title);
      datasets.set(name, entries);
    }
  }
  if (!datasets.size) return null;
  return <section aria-label="Report sources" className={styles.inspectBlock}>
    <h3>Report sources</h3>
    {[...datasets].sort(([first], [second]) => first.localeCompare(second)).map(([name, entries]) =>
      <details className={styles.inspectDisclosure} key={name}>
        <summary>{name} <span>{entries.size}</span></summary>
        <ul className={styles.sourceLinks}>
          {[...entries].map(([id, title]) => <li key={id}><button type="button" onClick={() => select(id)}>{title}</button></li>)}
        </ul>
      </details>)}
  </section>;
}
