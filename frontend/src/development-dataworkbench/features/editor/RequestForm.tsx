import { useRef, useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";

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
  type RequestFields,
} from "@/development-dataworkbench/domain/request";
import { economyNames } from "@/development-dataworkbench/domain/tile-map";
import { LIVE } from "@/development-dataworkbench/live/mode";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { ChoiceChips } from "./ChoiceChips";
import { EconomyPicker } from "./EconomyPicker";
import { SourcesField } from "./SourcesField";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const LABEL = "text-[0.8125rem] font-semibold text-ink-muted";
const SELECT = `h-11 w-full rounded-md border border-input bg-card px-3 text-base text-ink ${FOCUS}`;

// A native select: the browser gives the list, keyboard use and the screen reader names (R-21).
function Select({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  /** The accessible name, when no visible label names it. */
  label?: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <select
      id={id}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={SELECT}
    >
      <option value="">{messages.request.choose}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

const asOptions = (items: readonly (string | number)[]) =>
  items.map((item) => ({ value: String(item), label: String(item) }));

// Presentational (R-27): the fields of the new-report form, inside the sheet. Values in, changes and
// Continue out. The only local state is the validation message, which belongs to the form. Every control has a programmatic label (R-22). The
// request is the one required field; its error is tied to the field and focus moves to it.
export function RequestForm({
  values,
  onChange,
  onContinue,
  onClear,
  action,
  pending = null,
  failure = null,
}: {
  values: RequestFields;
  onChange: <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => void;
  onContinue: () => void;
  /** Puts every answer back to its default. */
  onClear: () => void;
  /** The name of the main button. */
  action: string;
  /** What goes on while the report is made. Continue waits until it is done. */
  pending?: string | null;
  /** Why the last Continue did not make the report. */
  failure?: string | null;
}) {
  const [error, setError] = useState(false);
  const [sourcesError, setSourcesError] = useState(false);
  const tone = parseToneLength(values.toneLength);
  const period = parsePeriod(values.period);
  const requestRef = useRef<HTMLTextAreaElement>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (values.request.trim() === "") {
      setError(true);
      requestRef.current?.focus();
      return;
    }
    setError(false);
    if ((values.sources ?? []).length === 0) {
      setSourcesError(true);
      document.getElementById("request-source-data360")?.focus();
      return;
    }
    setSourcesError(false);
    onContinue();
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label={messages.request.heading}
      className="flex w-full flex-col gap-5"
    >
      {/* With the API the form starts empty, and Continue makes a real report. */}
      {LIVE ? null : <p className="text-[0.8125rem] leading-5 text-ink-muted">{messages.request.sampleHint}</p>}

      <div className="flex flex-col gap-1">
        <Label htmlFor="request-text" className="text-[0.8125rem] font-semibold text-ink-muted">
          {messages.request.requestLabel}
        </Label>
        <Textarea
          id="request-text"
          ref={requestRef}
          rows={2}
          value={values.request}
          onChange={(event) => {
            onChange("request", event.target.value);
            if (error && event.target.value.trim() !== "") setError(false);
          }}
          aria-required="true"
          aria-invalid={error}
          aria-describedby={error ? "request-hint request-error" : "request-hint"}
          className={`min-h-11 text-base ${FOCUS}`}
        />
        <p id="request-hint" className="text-[0.8125rem] leading-5 text-ink-muted">
          {messages.request.requestHint}
        </p>
        {error ? (
          <p id="request-error" role="alert" className="text-sm font-semibold text-error">
            {messages.request.requestError}
          </p>
        ) : null}
      </div>

      <div className="grid gap-5">
        <ChoiceChips
          legend={messages.request.reportType}
          options={REPORT_TYPES}
          value={values.reportTypeId}
          onChange={(id) => onChange("reportTypeId", id)}
        />
        <ChoiceChips
          legend={messages.request.persona}
          options={PERSONAS}
          value={values.personaId}
          onChange={(id) => onChange("personaId", id)}
        />
        <TextField
          id="request-audience"
          label={messages.request.audience}
          value={values.audience}
          onChange={(v) => onChange("audience", v)}
        />

        <fieldset className="flex min-w-0 flex-col gap-1">
          <legend className={`mb-1 ${LABEL}`}>
            {messages.request.toneLength}
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <Select
              id="request-tone"
              label={messages.request.tone}
              value={tone.tone}
              options={asOptions(TONES)}
              onChange={(next) =>
                onChange("toneLength", formatToneLength(next, tone.length))
              }
            />
            <Select
              id="request-length"
              label={messages.request.length}
              value={tone.length}
              options={asOptions(LENGTHS)}
              onChange={(next) =>
                onChange("toneLength", formatToneLength(tone.tone, next))
              }
            />
          </div>
        </fieldset>

        <div className="flex flex-col gap-1">
          <Label htmlFor="request-economies" className={LABEL}>
            {messages.request.economies}
          </Label>
          <EconomyPicker
            id="request-economies"
            options={economyNames()}
            value={parseEconomies(values.economies)}
            onChange={(names) => onChange("economies", formatEconomies(names))}
          />
        </div>

        {/* Only the API reads the indicators (see development-dataworkbench/live). */}
        {LIVE ? (
          <TextField
            id="request-indicators"
            label={messages.request.indicators}
            value={values.indicators}
            onChange={(v) => onChange("indicators", v)}
          />
        ) : null}

        <fieldset className="flex min-w-0 flex-col gap-1">
          <legend className={`mb-1 ${LABEL}`}>{messages.request.period}</legend>
          <div className="grid grid-cols-2 gap-3">
            <Select
              id="request-period-from"
              label={messages.request.periodFromLabel}
              value={period.from === null ? "" : String(period.from)}
              // The from year cannot pass the to year, nor the to year come before the from year.
              options={asOptions(
                PERIOD_YEARS.filter(
                  (y) => period.to === null || y <= period.to,
                ),
              )}
              onChange={(next) =>
                onChange(
                  "period",
                  formatPeriod(next ? Number(next) : null, period.to),
                )
              }
            />
            <Select
              id="request-period-to"
              label={messages.request.periodToLabel}
              value={period.to === null ? "" : String(period.to)}
              options={asOptions(
                PERIOD_YEARS.filter(
                  (y) => period.from === null || y >= period.from,
                ),
              )}
              onChange={(next) =>
                onChange(
                  "period",
                  formatPeriod(period.from, next ? Number(next) : null),
                )
              }
            />
          </div>
        </fieldset>

        <SourcesField
          idPrefix="request"
          values={values}
          error={sourcesError}
          onChange={(key, value) => {
            onChange(key, value);
            if (key === "sources" && Array.isArray(value) && value.length > 0) setSourcesError(false);
          }}
        />
      </div>

      {failure ? (
        <p id="request-failure" role="alert" className="text-sm font-semibold text-error">
          {failure}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        {LIVE ? (
          <p id="request-pending" role="status" className="text-base text-ink-muted">
            {pending}
          </p>
        ) : (
          <p className="text-base text-ink-muted">{messages.request.nothingFetched}</p>
        )}
        <div className="ms-auto flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="lg"
          disabled={pending !== null}
          onClick={() => {
            setError(false);
            setSourcesError(false);
            onClear();
          }}
          className={`h-11 px-4 text-base ${FOCUS}`}
        >
          {messages.summary.clear}
        </Button>
        <Button
          type="submit"
          size="lg"
          aria-disabled={pending ? true : undefined}
          aria-busy={pending ? true : undefined}
          aria-describedby={failure ? "request-failure" : pending ? "request-pending" : undefined}
          className={`h-11 px-6 text-base font-semibold ${FOCUS}${pending ? " opacity-60" : ""}`}
        >
          {pending ? <LoaderCircle aria-hidden className="motion-safe:animate-spin" /> : null}
          {action}
        </Button>
        </div>
      </div>
    </form>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className={LABEL}>
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`h-11 text-base ${FOCUS}`}
      />
    </div>
  );
}
