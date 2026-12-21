import { useEffect, type FormEvent } from "react";
import { cn } from "cn";

import {
  LENGTHS,
  PERSONAS,
  REPORT_TYPES,
  TONES,
  formatEconomies,
  formatIndicators,
  formatToneLength,
  parseEconomies,
  parseIndicators,
  parseToneLength,
} from "@/development-dataworkbench/domain/request";
import { INDICATOR_NAMES } from "@/development-dataworkbench/domain/indicators";
import { economyNames } from "@/development-dataworkbench/domain/tile-map";
import { ChoiceChips } from "@/development-dataworkbench/features/editor/ChoiceChips";
import { EconomyPicker } from "@/development-dataworkbench/features/editor/EconomyPicker";
import { PeriodPicker } from "@/development-dataworkbench/features/editor/PeriodPicker";
import { SourcesField } from "@/development-dataworkbench/features/editor/SourcesField";
import { JourneyFooter, JourneyForm, JourneyHeading } from "@/development-dataworkbench/features/journey/JourneyParts";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LIVE } from "@/development-dataworkbench/live/mode";

import { CorrectionNote } from "./CorrectionNote";
import { DataStatus } from "./DataStatus";
import { GUIDED_CARD, GuidedProgress, GuidedSummary } from "./GuidedProgress";
import { IndicatorChoices } from "./IndicatorChoices";
import { LayoutChoices, TemplateChoices } from "./PageChoices";
import { WidgetChoices } from "./WidgetChoices";
import { useGuidedFlow } from "./use-guided-flow";

const g = messages.guidedFlow;
const q = messages.request.guided.questions;
const r = messages.request;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";
const LABEL = "text-base font-semibold text-ink-heading";

const asChips = (items: readonly string[]) => items.map((item) => ({ id: item, label: item }));

// The guided report as a flow of its own (owner request 2026-12-10). It follows the Get started
// journey's flow: the progress card, then each step in a card of its own, with the report so far beside
// them on a wide screen (owner's reference, 2026-12-15). The page scrolls, never the card. Back and
// Continue end every step; the last step builds the report and opens the canvas. The
// questions are the New report form's, in four steps, then the page templates and the page layout
// (reviewer feedback 2026-12-12), with suggestions from the answers so far. "page" fills the /guided screen under the
// app bar; "embedded" sits in a section of the home page, with an h2 and no focus move on load
// (R-21). Labels on every field (R-22); the tracker says each step's state in words (R-20).
export function GuidedFlow({ variant = "page" }: { variant?: "page" | "embedded" }) {
  const flow = useGuidedFlow(variant);
  const { step, values, onChange, error } = flow;
  const embedded = variant === "embedded";
  const tone = parseToneLength(values.toneLength);
  const copy = g.steps[step];
  const indicators = parseIndicators(values.indicators);

  // The page scrolls, not the step: each step opens from the top.
  useEffect(() => {
    if (!embedded) document.getElementById("main")?.scrollTo({ top: 0 });
  }, [step, embedded]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (flow.next()) return;
    // The missing answer: its field takes focus, with its error tied to it.
    const id =
      step === "report"
        ? "guided-request"
        : step === "reader"
          ? "guided-role"
        : step === "scope"
          ? "guided-indicators"
          : step === "widgets"
          ? "guided-widgets"
          : step === "template"
          ? `guided-template-${flow.pages.suggestedTemplates[0]}`
          : "guided-source-data360";
    document.getElementById(id)?.focus();
  }

  const dataStatus = { state: flow.widgets.dataCheck, onCheckAgain: flow.widgets.checkAgain, onSkip: flow.widgets.skipCheck };
  const questions = (
    <div className="flex min-h-0 min-w-0 flex-col gap-4 sm:gap-5">
      <GuidedProgress steps={flow.stepStates} index={flow.index} onStep={flow.goTo} />
      <div
        className={cn(
          GUIDED_CARD,
          "flex flex-col text-ink",
          embedded ? "h-[min(40rem,calc(100dvh-10rem))] min-h-0 overflow-hidden" : "p-5 sm:p-7"
        )}
      >
        {/* Keyed by step, so each step's heading mounts and takes focus after Back or Continue. */}
        <JourneyForm
          key={step}
          onSubmit={submit}
          inPage={!embedded}
          footer={
            <JourneyFooter
              inPage={!embedded}
              onBack={flow.back}
              action={flow.index === flow.total - 1 ? g.finish : messages.journey.continue}
              pending={flow.building ? g.building : flow.checking ? g.correction.checking : undefined}
            />
          }
        >
          <JourneyHeading
            intro={copy.intro}
            level={embedded ? 2 : 1}
            focusOnMount={!embedded || flow.moved}
            compact
          >
            {copy.title}
          </JourneyHeading>

          {/* What was corrected is said on its own step and on the one that opens after it. */}
          <CorrectionNote
            corrections={flow.corrections.filter(({ field }) => (field === "request" ? step === "report" || step === "reader" : step === "reader" || step === "scope"))}
            onUndo={flow.undoCorrection}
          />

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
                  className={`rounded-sm text-sm pointer-coarse:text-base ${FOCUS}`}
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
                <ul aria-labelledby="guided-examples" className="flex flex-wrap gap-1.5">
                  {q.examples.map((example) => (
                    <li key={example} className="min-w-0 max-w-full">
                      <button
                        type="button"
                        aria-pressed={values.request === example}
                        onClick={() => onChange("request", example)}
                        className={cn(
                          "min-h-8 max-w-full cursor-pointer rounded-[6px] border px-3 py-1 text-start text-[0.8125rem] leading-5 pointer-coarse:min-h-11 whitespace-normal transition-[color,background-color,border-color,box-shadow]",
                          // The one under the pointer is plainly the one a click chooses (owner request
                          // 2026-12-20): its border and words take the chosen colour, with a ring.
                          values.request === example
                            ? "border-chosen bg-chosen text-white hover:shadow-md"
                            : "border-line-strong/60 bg-card text-ink hover:border-chosen hover:bg-tint-hover hover:text-chosen hover:shadow-[0_0_0_1px_var(--color-chosen)]",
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
                rows
                legendClassName={LABEL}
                options={REPORT_TYPES}
                value={values.reportTypeId}
                onChange={(id) => onChange("reportTypeId", id)}
              />
              {flow.foundType && values.request.trim() !== "" ? (
                <p className="-mt-2 text-sm text-ink-muted">{q.typeFound}</p>
              ) : null}
            </>
          ) : null}

          {step === "reader" ? (
            <>
              <ChoiceChips
                legend={q.persona}
                rows
                legendClassName={LABEL}
                options={PERSONAS}
                value={values.personaId}
                onChange={(id) => onChange("personaId", id)}
              />
              {values.personaId === "custom" ? (
                <div className="-mt-2 flex flex-col gap-2">
                  <label htmlFor="guided-role" className="text-sm font-semibold text-ink-heading">
                    {q.role}
                  </label>
                  <Input
                    id="guided-role"
                    maxLength={120}
                    value={values.role ?? ""}
                    placeholder={q.rolePlaceholder}
                    aria-required="true"
                    aria-invalid={error === "role"}
                    aria-describedby={error === "role" ? "guided-role-error" : undefined}
                    onChange={(event) => onChange("role", event.target.value)}
                    className={`h-9 rounded-[6px] text-sm pointer-coarse:h-11 pointer-coarse:text-base ${FOCUS}`}
                  />
                  {error === "role" ? (
                    <p id="guided-role-error" role="alert" className="text-sm font-semibold text-error">
                      {q.roleError}
                    </p>
                  ) : null}
                </div>
              ) : null}
              <div className="flex flex-col gap-2">
                <label htmlFor="guided-audience" className={LABEL}>
                  {q.audience}
                </label>
                <Input
                  id="guided-audience"
                  value={values.audience}
                  onChange={(event) => onChange("audience", event.target.value)}
                  className={`h-9 rounded-[6px] text-sm pointer-coarse:h-11 pointer-coarse:text-base ${FOCUS}`}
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
              <div className="grid items-start gap-6 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-2">
                  <label htmlFor="guided-economies" className={LABEL}>
                    {q.economies}
                  </label>
                  <EconomyPicker
                    id="guided-economies"
                    options={economyNames()}
                    value={parseEconomies(values.economies)}
                    onChange={(names) => onChange("economies", formatEconomies(names))}
                  />
                  {flow.foundEconomies.length > 0 ? (
                    <p className="text-sm text-ink-muted">
                      {flow.foundRegions.length > 0
                        ? q.regionsFound(flow.foundRegions.join(", "))
                        : q.economiesFound(flow.foundEconomies.join(", "))}
                    </p>
                  ) : null}
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <label htmlFor="guided-period" className={LABEL}>
                    {q.period}
                  </label>
                  <PeriodPicker id="guided-period" value={values.period} onChange={(next) => onChange("period", next)} />
                </div>
              </div>
              {/* The chat asks for these as well, so a plan edited here keeps them in view. One the
                  list does not have (typed elsewhere) stays choosable. */}
              <div id="guided-indicators" tabIndex={-1} className="flex flex-col gap-2 outline-none">
                <IndicatorChoices
                  legend={LIVE ? q.indicatorsLive : q.indicators}
                  legendClassName={LABEL}
                  suggested={flow.suggestedIndicators}
                  options={INDICATOR_NAMES}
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

          {step === "widgets" ? (
            <WidgetChoices
              widgets={flow.widgets.structures}
              onChange={flow.widgets.changeStructures}
              suggestions={flow.widgets.suggestions}
              dataCheck={flow.widgets.dataCheck}
              indicators={flow.widgets.indicators}
              saved={flow.widgets.saved}
              onSave={flow.widgets.saveWidget}
              error={error === "widgets"}
            />
          ) : null}

          {/* The panel beside the step shows this on a wide screen. */}
          {step === "widgets" ? <DataStatus {...dataStatus} className={cn("border-t border-line pt-6", !embedded && "lg:hidden")} /> : null}

          {step === "layout" ? (
            <LayoutChoices
              value={flow.pages.layout}
              onChange={flow.pages.setLayout}
              summary={flow.pages.summary}
              freeform={flow.pages.freeform}
              onFreeform={LIVE ? flow.pages.toggleFreeform : undefined}
              widgets={LIVE ? flow.widgets.structures : undefined}
              data={flow.widgets.dataCheck.data}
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
  if (embedded) return questions;
  return (
    <div className="grid w-full items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {questions}
      <div className="hidden lg:sticky lg:top-0 lg:block">
        <GuidedSummary steps={flow.stepStates} missing={flow.missing}>
          <DataStatus {...dataStatus} className="border-t border-line pt-4" />
        </GuidedSummary>
      </div>
    </div>
  );
}
