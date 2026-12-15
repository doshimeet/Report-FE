import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, FileText, ListChecks, PenLine } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";

import { LENGTHS, REPORT_TYPES, TONES } from "@/atlas/domain/request";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { reportEditorPath, ROUTES } from "@/atlas/platform/routes";
import { createEmptyCanvas, reportError } from "@/atlas/services/report-document";
import { StudioBrand, StudioButton } from "../report-studio/StudioChrome";
import styles from "../report-studio/studio.module.css";

import { GuidedData } from "./GuidedData";
import { guidedSeriesKey, sharedYears, useGuidedIntake, type GuidedIntakeFlow } from "./use-guided-intake";

const m = messages.guidedIntake;
const selectStyle = "h-11 w-full rounded-md border border-input bg-card px-3 text-base focus-visible:outline-2 focus-visible:outline-ring";

function RequestReview({ flow }: { flow: GuidedIntakeFlow }) {
  const yearCount = Number(flow.to) - Number(flow.from) + 1;
  return (
    <>
      <label className="flex max-w-xs flex-col gap-2 font-semibold text-ink-heading">
        {m.reportType}
        <select className={selectStyle} value={flow.format}
          onChange={(event) => flow.chooseFormat(event.target.value)} disabled={flow.pending}
          aria-invalid={Boolean(flow.formatError)} aria-describedby={flow.formatError ? "guided-format-error" : undefined}>
          {REPORT_TYPES.filter(({ id }) => id !== "from-scratch").map(({ id, label }) =>
            <option key={id} value={id.replaceAll("-", "_")}>{label}</option>
          )}
        </select>
        {flow.formatError ? <span id="guided-format-error" className="text-sm text-error">{flow.formatError}</span> : null}
      </label>
      <section aria-labelledby="guided-coverage" className="flex flex-col gap-2">
        <h2 id="guided-coverage" className="font-bold text-ink-heading">{m.dataCoverage}</h2>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {flow.indicators.map((indicator) => {
            const key = guidedSeriesKey(indicator);
            const result = flow.coverage?.find((item) => guidedSeriesKey(item) === key);
            const common = result ? sharedYears(result) : [];
            const incomplete = result && Object.values(result.years).some((years) => years.length < yearCount);
            return (
              <li key={key} className="flex flex-col gap-2 px-4 py-3">
                <div>
                  <p className="font-semibold text-ink">{result?.name ?? indicator.name}</p>
                  <p className="text-sm text-ink-muted">
                    {["Data360", indicator.dataset, result?.unit ?? indicator.unit].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {result ? (
                  <>
                    <dl className="grid gap-x-5 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                      {flow.economies.map((economy) => {
                        const years = result.years[economy.code] ?? [];
                        return (
                          <div key={economy.code} className="contents">
                            <dt className="font-semibold text-ink">{economy.name}</dt>
                            <dd className="break-words text-ink-muted">
                              {!years.length ? m.noObservations : years.length === yearCount ? m.allYears :
                                `${m.someYears(years.length, yearCount)} (${years.join(", ")})`}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                    {result.ambiguous ? <p className="text-sm font-semibold text-error">{m.ambiguous}</p> : null}
                    {flow.format === "comparative_analysis" && flow.economies.length > 1 && !common.length ?
                      <p className="text-sm font-semibold text-error">{m.noCommonYears}</p> : null}
                    {flow.economies.length > 1 && incomplete && common.length ?
                      <p className="text-sm text-ink-muted">{m.commonYears(common.join(", "))}</p> : null}
                    {incomplete && !(flow.format === "comparative_analysis" && !common.length) &&
                    Object.values(result.years).some((years) => years.length) ?
                      <p className="text-sm text-ink-muted">{m.missing}</p> : null}
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
        {flow.coverage === null && !flow.pending ? (
          <Button type="button" variant="outline" className="h-11 self-start" onClick={() => void flow.runCoverage()}>
            {m.retryCoverage}
          </Button>
        ) : null}
      </section>
      <details className="group border-t border-border pt-3">
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 font-semibold text-ink-heading">
          <ChevronDown aria-hidden className="size-4 group-open:rotate-180" />
          {m.writing}
        </summary>
        <p className="mb-3 text-sm text-ink-muted">{m.writingIntro}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {m.audience}
            <Input className="h-11 text-base" value={flow.audience} maxLength={200}
              onChange={(event) => flow.setAudience(event.target.value)} disabled={flow.pending} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {messages.request.tone}
            <select className={selectStyle} value={flow.tone}
              onChange={(event) => flow.setTone(event.target.value)} disabled={flow.pending}>
              <option value="">{m.defaultOption}</option>
              {TONES.map((tone) => <option key={tone}>{tone}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {messages.request.length}
            <select className={selectStyle} value={flow.length}
              onChange={(event) => flow.setLength(event.target.value)} disabled={flow.pending}>
              <option value="">{m.defaultOption}</option>
              {LENGTHS.map((length) => <option key={length}>{length}</option>)}
            </select>
          </label>
        </div>
      </details>
    </>
  );
}

const examples = [
  ["Income per person", "Show trends in GDP per capita in Kenya from 2019 to 2023."],
  ["Electricity access", "Compare access to electricity in Kenya and Ghana from 2015 to 2022."],
  ["Life expectancy", "Show trends in life expectancy in Japan from 2000 to 2022."],
];

export function GuidedIntake({ initialRequest }: { initialRequest?: string }) {
  const router = useRouter();
  const flow = useGuidedIntake(initialRequest);
  const [blank, setBlank] = useState(false);
  const [blankError, setBlankError] = useState("");
  async function openBlank() {
    setBlank(true);
    setBlankError("");
    try {
      const report = await createEmptyCanvas();
      await router.push(reportEditorPath(report.id));
    } catch (error) {
      setBlankError(reportError(error, "The blank canvas could not open. Try again."));
    } finally {
      setBlank(false);
    }
  }
  const { step, mode, pending, error } = flow;
  const guided = mode === "guided";
  const actionDisabled = pending || blank || (guided && step === 2 && (flow.coverage === null || flow.blocked || !!flow.formatError));
  const action = guided && step === 0 ? "Find suggestions" : guided && step === 1 ? "Check data" : "Create outline";

  return (
    <div className={styles.studio}>
      <StudioBrand />
      <main id="main" className={styles.intake}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href={ROUTES.reports}>Reports</Link><ChevronRight size={13} /><span>New report</span>
        </nav>
        <div className={styles.intakeIntro}>
          <div><h1>Create a report</h1>
            <p>Describe your report. Review the proposed outline before you generate its content.</p></div>
          <StudioButton type="button" disabled={pending || blank} onClick={() => void openBlank()}>
            {blank ? "Opening canvas…" : "Start with a blank canvas"}
          </StudioButton>
        </div>
        {blankError && <p className={styles.error} role="alert">{blankError}</p>}
        <form className={styles.intakeForm} onSubmit={(event) => { event.preventDefault(); void flow.next(); }}>
          <div className={styles.intakeFormHead}>
            <div role="group" aria-label="Request mode" className={styles.segmented}>
              <button type="button" aria-pressed={!guided} disabled={pending} onClick={() => flow.changeMode("freeform")}><PenLine size={15} />Freeform</button>
              <button type="button" aria-pressed={guided} disabled={pending} onClick={() => flow.changeMode("guided")}><ListChecks size={16} />Guided</button>
            </div>
          </div>
          <div className={styles.intakeBody}>
            <label htmlFor="guided-intake-question">What report do you want to create?</label>
            <textarea id="guided-intake-question" value={flow.question} onChange={(event) => flow.setQuestion(event.target.value)}
              maxLength={2000} rows={5} disabled={pending} aria-required="true"
              placeholder="For example, show trends in GDP per capita in Kenya from 2019 to 2023." />
            {!flow.question.trim() && step === 0 && (
              <div className={styles.examples}>
                <span>Try an example</span>
                {examples.map(([name, text]) => <button key={name} type="button" onClick={() => flow.setQuestion(text)}>{name}<ArrowRight size={13} /></button>)}
              </div>
            )}
            {(guided && step < 2) || (!guided && flow.missing) ? (
              <section className={styles.intakeFields} aria-label="Report details">
                <h2>{guided ? "Report details" : "Add details to complete the outline"}</h2>
                <fieldset disabled={pending} className="grid min-w-0 gap-5"><GuidedData flow={flow} /></fieldset>
              </section>
            ) : null}
            {guided && step === 2 ? <fieldset disabled={pending} className={styles.intakeFields} aria-label="Review data"><RequestReview flow={flow} /></fieldset> : null}
            {error && <p className={styles.error} role="alert">{error}</p>}
          </div>
          <div className={styles.intakeFooter}>
            <div role="status">
              {pending ? <span className={styles.running}>{flow.progress || "Working…"}</span> :
                guided && step === 2 ? <StudioButton onClick={() => flow.goTo(1)} icon={ArrowLeft}>Edit details</StudioButton> :
                  <span className={styles.subtle}><FileText size={15} />Outline first. Generate when ready.</span>}
            </div>
            <StudioButton type="submit" primary icon={ArrowRight} disabled={actionDisabled}>{action}</StudioButton>
          </div>
        </form>
      </main>
    </div>
  );
}
