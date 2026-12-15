import { ChartNoAxesCombined, CircleAlert, CircleCheck, FileText, Hash, Table2 } from "lucide-react";

import { messages } from "@/atlas/platform/messages";
import type { GuidedCoverage, GuidedIndicator } from "@/atlas/services/guided";

import { StudioButton } from "../report-studio/StudioChrome";
import { layoutNames, reportTypeName } from "./review-labels";
import { guidedSeriesKey, sharedYears, type GuidedIntakeFlow } from "./use-guided-intake";
import styles from "./guided-intake.module.css";

const m = messages.guidedIntake;
const widgetLabels = {
  narrative: { icon: FileText, label: "Text" },
  chart: { icon: ChartNoAxesCombined, label: "Chart" },
  table: { icon: Table2, label: "Table" },
  kpi: { icon: Hash, label: "Key figure" },
};

function RequestSummary({ flow }: { flow: GuidedIntakeFlow }) {
  const period = flow.from && flow.to
    ? flow.from === flow.to ? flow.from : `${flow.from}–${flow.to}`
    : flow.from ? `From ${flow.from}` : flow.to ? `Through ${flow.to}` : "Unspecified";
  const facts = [
    ["Report type", reportTypeName(flow.format)],
    ["Layout", layoutNames[flow.layout]],
    ["Economies", flow.economies.map(({ name }) => name).join(", ") || "Unspecified"],
    ["Period", period],
    ["Audience", flow.audience.trim()],
    ["Tone", flow.tone],
    ["Length", flow.length],
  ];
  return (
    <section aria-labelledby="intake-review-request" className={styles.summary}>
      <h2 id="intake-review-request">Your request</h2>
      <p>{flow.question}</p>
      <dl>
        {facts.filter(([, value]) => value).map(([name, value]) => (
          <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  );
}

function OutlinePreview({ flow }: { flow: GuidedIntakeFlow }) {
  const unit = flow.layout === "document" ? "Page" : "Section";
  return (
    <section aria-labelledby="intake-review-outline" className={styles.panel}>
      <div className={styles.panelHead}>
        <h2 id="intake-review-outline">Proposed outline</h2>
        <p>The outline can adapt these titles and widgets to your request.</p>
      </div>
      {flow.review?.pages.length ? <ol className={styles.outlineList}>
        {flow.review.pages.map((page, index) => (
          <li key={page.title}>
            <span className={styles.pageLabel}>{unit} {index + 1}</span>
            <h3>{page.title}</h3>
            <ul className={styles.widgetList} aria-label="Planned widgets">
              {[...new Set(page.widgets)].map((type) => {
                const { icon: Icon, label } = widgetLabels[type];
                return <li key={type}><Icon size={13} aria-hidden />{label}</li>;
              })}
            </ul>
          </li>
        ))}
      </ol> : <p className={styles.panelNotice}>{flow.pending ? "Preparing the preview…" : "Preview unavailable."}</p>}
    </section>
  );
}

function Availability({ coverage, flow }: { coverage: GuidedCoverage; flow: GuidedIntakeFlow }) {
  const span = Number(flow.to) - Number(flow.from) + 1;
  const common = sharedYears(coverage);
  const incomplete = Object.values(coverage.years).some((years) => years.length < span);
  const any = Object.values(coverage.years).some((years) => years.length);
  const noCommon = flow.format === "comparative_analysis" && common.length === 0;
  return (
    <>
      <dl className={styles.seriesYears}>
        {flow.economies.map((economy) => {
          const years = coverage.years[economy.code] ?? [];
          return (
            <div key={economy.code}>
              <dt>{economy.name}</dt>
              <dd data-complete={years.length === span}>
                {years.length === span ? <CircleCheck aria-hidden size={14} /> : <CircleAlert aria-hidden size={14} />}
                {years.length === 0 ? m.noObservations : years.length === span ? m.allYears : m.someYears(years.length, span)}
              </dd>
            </div>
          );
        })}
      </dl>
      {coverage.ambiguous ? <p className={styles.warning}>{m.ambiguous}</p> :
        !any ? <p className={styles.warning}>Choose a different indicator or period.</p> :
        noCommon ? <p className={styles.warning}>{m.noCommonYears}</p> :
        incomplete ? <p className={styles.panelNote}>{m.missing}</p> : null}
    </>
  );
}

function SeriesAvailability({ indicator, flow }: { indicator: GuidedIndicator; flow: GuidedIntakeFlow }) {
  const checked = flow.review?.series.find((item) => guidedSeriesKey(item) === guidedSeriesKey(indicator));
  return (
    <li>
      <h3>{checked?.coverage?.name ?? indicator.name}</h3>
      <p className={styles.seriesSource}>
        {["Data360", indicator.dataset, checked?.coverage?.unit ?? indicator.unit].filter(Boolean).join(" · ")}
      </p>
      {checked?.coverage ? <Availability coverage={checked.coverage} flow={flow} /> :
        <p className={checked?.error ? styles.warning : styles.panelNote}>
          {checked?.error ?? (flow.pending ? "Checking availability…" : "Availability has not been checked.")}
        </p>}
    </li>
  );
}

function DataReview({ flow }: { flow: GuidedIntakeFlow }) {
  const hasError = !flow.review || flow.review.series.some(({ error }) => Boolean(error));
  const retry = hasError || (flow.mode === "freeform" && flow.discoveryIssue);
  const span = Number(flow.to) - Number(flow.from) + 1;
  const complete = flow.canCreate && flow.unmatched.length === 0 && flow.review?.series.every(({ coverage }) =>
    coverage && Object.values(coverage.years).every((years) => years.length === span));
  return (
    <section aria-labelledby="intake-review-data" className={styles.panel}>
      <div className={styles.panelHead}>
        <h2 id="intake-review-data">Data availability</h2>
        <p>{complete ? "All requested data is available." : "Data360 coverage for each economy and year in the request."}</p>
      </div>
      {flow.missing.length > 0 || flow.unmatched.length > 0 ? (
        <div className={styles.scopeNotice}>
          {flow.missing.length > 0 && <ul>
            {flow.missing.map((item) => <li key={item}>{item}</li>)}
          </ul>}
          {flow.unmatched.length > 0 && <p>No automatic match for {flow.unmatched.join(", ")}.</p>}
        </div>
      ) : null}
      {flow.indicators.length ? (
        <ul className={styles.seriesList}>
          {flow.indicators.map((item) => <SeriesAvailability key={guidedSeriesKey(item)} indicator={item} flow={flow} />)}
        </ul>
      ) : <p className={styles.panelNotice}>{flow.pending ? "Checking your request…" : "No Data360 indicators selected."}</p>}
      {retry && !flow.pending && (
        <div className={styles.panelNotice}>
          <StudioButton type="button" onClick={() => void flow.retryReview()}>{m.retryCoverage}</StudioButton>
        </div>
      )}
    </section>
  );
}

export function IntakeReview({ flow }: { flow: GuidedIntakeFlow }) {
  return (
    <div className={styles.review}>
      <RequestSummary flow={flow} />
      <div className={styles.reviewGrid}>
        <OutlinePreview flow={flow} />
        <DataReview flow={flow} />
      </div>
    </div>
  );
}
