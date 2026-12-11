import type { FormEvent } from "react";
import { cn } from "cn";

import {
  LENGTHS,
  PERIOD_YEARS,
  PERSONAS,
  REPORT_TYPES,
  TONES,
  formatEconomies,
  formatPeriod,
  formatToneLength,
  parseEconomies,
  parsePeriod,
  parseToneLength,
} from "@/atlas/domain/request";
import { economyNames } from "@/atlas/domain/tile-map";
import { ChoiceChips } from "@/atlas/features/editor/ChoiceChips";
import { EconomyPicker } from "@/atlas/features/editor/EconomyPicker";
import { SourcesField } from "@/atlas/features/editor/SourcesField";
import { JourneyFooter, JourneyForm, JourneyHeading } from "@/atlas/features/journey/JourneyParts";
import { StepTracker } from "@/atlas/features/journey/StepTracker";
import { LIVE } from "@/atlas/live/mode";
import { messages } from "@/atlas/platform/messages";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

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
// journey's flow: the tracker on the navy band, one white card per step with its heading, and Back
// and Continue at the card's foot; the last step builds the report and opens the canvas. The
// questions are the New report form's, in four steps. "page" fills the /guided screen under the
// app bar; "embedded" sits in a section of the home page, with an h2 and no focus move on load
// (R-21). Labels on every field (R-22); the tracker says each step's state in words (R-20).
export function GuidedFlow({ variant = "page" }: { variant?: "page" | "embedded" }) {
  const flow = useGuidedFlow();
  const { step, values, onChange, error, pending, failure, scopeError } = flow;
  const embedded = variant === "embedded";
  const tone = parseToneLength(values.toneLength);
  const period = parsePeriod(values.period);
  const copy = g.steps[step];
  const intro = LIVE && step === "scope" ? g.liveScope : LIVE && step === "sources" ? g.liveSourcesIntro : copy.intro;

  function submit(event: FormEvent) {
    event.preventDefault();
    const id = flow.next();
    if (id) document.getElementById(id)?.focus();
  }

  return (
    <div className={cn("flex min-h-0 w-full flex-col gap-4", !embedded && "flex-1")}>
      <div className="flex w-full shrink-0 justify-center">
        <StepTracker step={flow.index + 1} names={g.stepNames} label={g.trackerLabel} tone={embedded ? "light" : "dark"} />
      </div>
      <div
        className={cn(
          "flex min-h-0 flex-col overflow-hidden rounded-[24px] bg-card text-ink sm:rounded-[32px]",
          embedded
            ? "border border-line shadow-[0_16px_40px_-16px_color-mix(in_srgb,var(--navy)_25%,transparent)]"
            : "shadow-[0_24px_60px_-12px_rgb(0_0_0/0.45)]",
          embedded ? "h-[min(40rem,calc(100dvh-10rem))]" : "flex-1"
        )}
      >
        {/* Keyed by step, so each step's heading mounts and takes focus after Back or Continue. */}
        <JourneyForm
          key={step}
          onSubmit={submit}
          footer={
            <JourneyFooter
              onBack={flow.index > 0 ? flow.back : undefined}
              pending={pending}
              action={flow.index === flow.total - 1 ? g.finish : messages.journey.continue}
            />
          }
        >
          <JourneyHeading
            intro={intro}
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
                <Textarea
                  id="guided-request"
                  rows={3}
                  value={values.request}
                  aria-required="true"
                  aria-invalid={error === "request"}
                  aria-describedby={error === "request" ? "guided-request-error" : undefined}
                  onChange={(event) => onChange("request", event.target.value)}
                  className={`text-base ${FOCUS}`}
                />
                {error === "request" ? (
                  <p id="guided-request-error" className="text-sm font-semibold text-error">
                    {r.requestError}
                  </p>
                ) : null}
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
                    id="guided-period-from"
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
              {LIVE && values.reportTypeId !== "from-scratch" ? (
                <div className="flex flex-col gap-2">
                  <label htmlFor="guided-indicators" className={LABEL}>{r.indicators}</label>
                  <Input
                    id="guided-indicators"
                    value={values.indicators}
                    aria-required="true"
                    aria-describedby="guided-indicators-hint"
                    onChange={(event) => onChange("indicators", event.target.value)}
                    className={`h-11 text-base ${FOCUS}`}
                  />
                  <p id="guided-indicators-hint" className="text-sm text-ink-muted">{g.indicatorsHint}</p>
                </div>
              ) : null}
              {scopeError ? <p role="alert" className="text-sm font-semibold text-error">{scopeError}</p> : null}
            </>
          ) : null}

          {step === "sources" ? (
            LIVE ? (
              <div className="flex flex-col gap-2">
                <h2 className={LABEL}>{r.sources}</h2>
                <p>{g.liveSource}</p>
                {pending ? <p role="status">{messages.live.working}</p> : null}
                {failure ? <p role="alert" className="text-sm font-semibold text-error">{failure}</p> : null}
              </div>
            ) : (
              <SourcesField
                idPrefix="guided"
                values={values}
                error={error === "sources"}
                legendClassName={LABEL}
                onChange={onChange}
              />
            )
          ) : null}
        </JourneyForm>
      </div>
    </div>
  );
}
