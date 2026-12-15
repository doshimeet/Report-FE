import type { FormEvent } from "react";
import { cn } from "cn";

import {
  LENGTHS,
  PERIOD_YEARS,
  PERSONAS,
  REPORT_TYPES,
  TONES,
  formatEconomies,
  formatIndicators,
  formatPeriod,
  formatToneLength,
  parseEconomies,
  parseIndicators,
  parsePeriod,
  parseToneLength,
} from "@/development-dataworkbench/domain/request";
import { INDICATOR_NAMES } from "@/development-dataworkbench/domain/indicators";
import { economyNames } from "@/development-dataworkbench/domain/tile-map";
import { ChoiceChips } from "@/development-dataworkbench/features/editor/ChoiceChips";
import { EconomyPicker } from "@/development-dataworkbench/features/editor/EconomyPicker";
import { MultiChips } from "@/development-dataworkbench/features/editor/MultiChips";
import { SourcesField } from "@/development-dataworkbench/features/editor/SourcesField";
import { JourneyFooter, JourneyForm, JourneyHeading } from "@/development-dataworkbench/features/journey/JourneyParts";
import { StepTracker } from "@/development-dataworkbench/features/journey/StepTracker";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LIVE } from "@/development-dataworkbench/live/mode";

import { LayoutChoices, TemplateChoices } from "./PageChoices";
import { useGuidedFlow } from "./use-guided-flow";

const g = messages.guidedFlow;
const q = messages.request.guided.questions;
const r = messages.request;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";
const LABEL = "text-base font-bold text-ink-heading";
const SELECT = `h-11 w-full rounded-md border border-input bg-card px-3 text-base text-ink ${FOCUS}`;

const asChips = (items: readonly string[]) => items.map((item) => ({ id: item, label: item }));

// The guided report as a flow of its own (owner request 2026-12-10). It follows the Get started
// journey's flow: the tracker on the light page (it was the navy band until 2026-12-14), one white card per step with its heading, and Back
// and Continue at the card's foot of every step; the last step builds the report and opens the canvas. The
// questions are the New report form's, in four steps, then the page templates and the page layout
// (reviewer feedback 2026-12-12), with suggestions from the answers so far. "page" fills the /guided screen under the
// app bar; "embedded" sits in a section of the home page, with an h2 and no focus move on load
// (R-21). Labels on every field (R-22); the tracker says each step's state in words (R-20).
export function GuidedFlow({ variant = "page" }: { variant?: "page" | "embedded" }) {
  const flow = useGuidedFlow(variant);
  const { step, values, onChange, error } = flow;
  const embedded = variant === "embedded";
  const tone = parseToneLength(values.toneLength);
  const period = parsePeriod(values.period);
  const copy = g.steps[step];
  const indicators = parseIndicators(values.indicators);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (flow.next()) return;
    // The missing answer: its field takes focus, with its error tied to it.
    const id =
      step === "report"
        ? "guided-request"
        : step === "scope"
          ? "guided-indicators"
          : step === "template"
          ? `guided-template-${flow.pages.suggestedTemplates[0]}`
          : "guided-source-data360";
    document.getElementById(id)?.focus();
  }

  return (
    <div className={cn("flex min-h-0 w-full flex-col gap-4", !embedded && "flex-1")}>
      <div className="flex w-full shrink-0 justify-center">
        <StepTracker
          step={flow.index + 1} names={flow.stepNames} label={g.trackerLabel} tone="light"
          onStep={flow.goTo}
        />
      </div>
      <div
        className={cn(
          "flex min-h-0 flex-col overflow-hidden rounded-[24px] bg-card text-ink sm:rounded-[32px]",
          "border border-line shadow-[0_16px_40px_-16px_color-mix(in_srgb,var(--navy)_25%,transparent)]",
          embedded ? "h-[min(40rem,calc(100dvh-10rem))]" : "flex-1"
        )}
      >
        {/* Keyed by step, so each step's heading mounts and takes focus after Back or Continue. */}
        <JourneyForm
          key={step}
          onSubmit={submit}
          footer={
            <JourneyFooter
              onBack={flow.back}
              action={flow.index === flow.total - 1 ? g.finish : messages.journey.continue}
              pending={flow.building ? g.building : undefined}
            />
          }
        >
          <JourneyHeading
            intro={copy.intro}
            level={embedded ? 2 : 1}
            focusOnMount={!embedded || flow.moved}
          >
            {copy.title}
          </JourneyHeading>

          {step === "report" ? (
            <>
              <div className="flex flex-col gap-2">
                <label htmlFor="guided-request" className={LABEL}>
                  {q.request}
                </label>
                <p id="guided-request-hint" className="text-sm text-ink-muted">
                  {q.requestHint}
                </p>
                <Textarea
                  id="guided-request"
                  rows={3}
                  value={values.request}
                  placeholder={q.requestPlaceholder}
                  aria-required="true"
                  aria-invalid={error === "request"}
                  aria-describedby={error === "request" ? "guided-request-hint guided-request-error" : "guided-request-hint"}
                  onChange={(event) => onChange("request", event.target.value)}
                  className={`text-base ${FOCUS}`}
                />
                {error === "request" ? (
                  <p id="guided-request-error" role="alert" className="text-sm font-semibold text-error">
                    {r.requestError}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-col gap-2">
                <p id="guided-examples" className="text-sm font-semibold text-ink-heading">
                  {q.examplesLabel}
                </p>
                <ul aria-labelledby="guided-examples" className="flex flex-wrap gap-2">
                  {q.examples.map((example) => (
                    <li key={example} className="min-w-0 max-w-full">
                      <button
                        type="button"
                        aria-pressed={values.request === example}
                        onClick={() => onChange("request", example)}
                        className={cn(
                          "max-w-full rounded-2xl border px-3 py-2 text-start text-sm whitespace-normal transition-colors",
                          values.request === example
                            ? "border-chosen bg-chosen text-white"
                            : "border-line-strong/60 bg-card text-ink hover:bg-tint-hover",
                          FOCUS
                        )}
                      >
                        {example}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <ChoiceChips
                legend={q.reportType}
                legendClassName={LABEL}
                options={REPORT_TYPES}
                value={values.reportTypeId}
                onChange={(id) => onChange("reportTypeId", id)}
              />
            </>
          ) : null}

          {step === "reader" ? (
            <>
              <ChoiceChips
                legend={q.persona}
                legendClassName={LABEL}
                options={PERSONAS}
                value={values.personaId}
                onChange={(id) => onChange("personaId", id)}
              />
              <div className="flex flex-col gap-2">
                <label htmlFor="guided-audience" className={LABEL}>
                  {q.audience}
                </label>
                <Input
                  id="guided-audience"
                  value={values.audience}
                  onChange={(event) => onChange("audience", event.target.value)}
                  className={`h-11 text-base ${FOCUS}`}
                />
              </div>
              <div className="flex flex-col gap-3">
                <p className={LABEL}>{q.toneLength}</p>
                <ChoiceChips
                  legend={r.tone}
                  options={asChips(TONES)}
                  value={tone.tone}
                  onChange={(next) => onChange("toneLength", formatToneLength(next, tone.length))}
                />
                <ChoiceChips
                  legend={r.length}
                  options={asChips(LENGTHS)}
                  value={tone.length}
                  onChange={(next) => onChange("toneLength", formatToneLength(tone.tone, next))}
                />
              </div>
            </>
          ) : null}

          {step === "scope" ? (
            <>
              <div className="flex flex-col gap-2">
                <label htmlFor="guided-economies" className={LABEL}>
                  {q.economies}
                </label>
                {flow.foundEconomies.length > 0 ? (
                  <p className="text-sm text-ink-muted">{q.economiesFound(flow.foundEconomies.join(", "))}</p>
                ) : null}
                <EconomyPicker
                  id="guided-economies"
                  options={economyNames()}
                  value={parseEconomies(values.economies)}
                  onChange={(names) => onChange("economies", formatEconomies(names))}
                />
              </div>
              <fieldset className="flex min-w-0 flex-col gap-2">
                <legend className={`${LABEL} mb-2`}>{q.period}</legend>
                <div className="grid max-w-md grid-cols-2 gap-3">
                  <select
                    aria-label={r.periodFromLabel}
                    value={period.from === null ? "" : String(period.from)}
                    onChange={(event) =>
                      onChange("period", formatPeriod(event.target.value ? Number(event.target.value) : null, period.to))
                    }
                    className={SELECT}
                  >
                    <option value="">{r.periodFrom}</option>
                    {PERIOD_YEARS.filter((y) => period.to === null || y <= period.to).map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={r.periodToLabel}
                    value={period.to === null ? "" : String(period.to)}
                    onChange={(event) =>
                      onChange("period", formatPeriod(period.from, event.target.value ? Number(event.target.value) : null))
                    }
                    className={SELECT}
                  >
                    <option value="">{r.periodTo}</option>
                    {PERIOD_YEARS.filter((y) => period.from === null || y >= period.from).map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </fieldset>
              {/* The chat asks for these as well, so a plan edited here keeps them in view. One the
                  list does not have (typed elsewhere) stays choosable. */}
              <div id="guided-indicators" tabIndex={-1} className="flex flex-col gap-2 outline-none">
                <MultiChips
                  legend={LIVE ? q.indicatorsLive : q.indicators}
                  legendClassName={LABEL}
                  options={[...new Set([...indicators, ...INDICATOR_NAMES])]}
                  value={indicators}
                  onChange={(names) => onChange("indicators", formatIndicators(names))}
                />
                {flow.foundIndicators.length > 0 ? (
                  <p className="text-sm text-ink-muted">{q.indicatorsFound(flow.foundIndicators.join(", "))}</p>
                ) : null}
                {error === "indicators" ? (
                  <p role="alert" className="text-sm font-semibold text-error">
                    {q.indicatorsError}
                  </p>
                ) : null}
              </div>
            </>
          ) : null}

          {step === "template" ? (
            <TemplateChoices
              suggested={flow.pages.suggestedTemplates}
              chosen={flow.pages.templates}
              onToggle={flow.pages.toggleTemplate}
              error={error === "template"}
              freeform={flow.pages.freeform}
              onFreeform={flow.pages.toggleFreeform}
            />
          ) : null}

          {step === "layout" ? (
            <LayoutChoices
              value={flow.pages.layout}
              onChange={flow.pages.setLayout}
              summary={flow.pages.summary}
            />
          ) : null}

          {step === "sources" ? (
            <SourcesField
              idPrefix="guided"
              values={values}
              error={error === "sources"}
              legendClassName={LABEL}
              onChange={onChange}
            />
          ) : null}
        </JourneyForm>
      </div>
    </div>
  );
}
