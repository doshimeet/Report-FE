import { useRef, useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";

import { PERSONAS, REPORT_TYPES, type RequestFields } from "@/atlas/domain/request";
import { LIVE } from "@/atlas/live/mode";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { ChoiceChips } from "./ChoiceChips";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

type TextKey = "audience" | "toneLength" | "economies" | "indicators" | "period";

const TEXT_FIELDS: { key: TextKey; label: string }[] = [
  { key: "audience", label: messages.request.audience },
  { key: "toneLength", label: messages.request.toneLength },
  { key: "economies", label: messages.request.economies },
  // Only the API reads the indicators (see atlas/live).
  ...(LIVE ? [{ key: "indicators" as const, label: messages.request.indicators }] : []),
  { key: "period", label: messages.request.period },
];

// Presentational (R-27): the fields of the new-report form, inside the sheet. Values in, changes and
// Continue out. The only local state is the validation message, which belongs to the form. Every control has a programmatic label (R-22). The
// request is the one required field; its error is tied to the field and focus moves to it.
export function RequestForm({
  values,
  onChange,
  onContinue,
  pending = null,
  failure = null,
}: {
  values: RequestFields;
  onChange: <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => void;
  onContinue: () => void;
  /** What goes on while the report is made. Continue waits until it is done. */
  pending?: string | null;
  /** Why the last Continue did not make the report. */
  failure?: string | null;
}) {
  const [error, setError] = useState(false);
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
          <p id="request-error" className="text-sm font-semibold text-error">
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
        {TEXT_FIELDS.map(({ key, label }) => (
          <div key={key} className="flex flex-col gap-1">
            <Label htmlFor={`request-${key}`} className="text-[0.8125rem] font-semibold text-ink-muted">
              {label}
            </Label>
            <Input
              id={`request-${key}`}
              value={values[key]}
              onChange={(event) => onChange(key, event.target.value)}
              className={`h-11 text-base ${FOCUS}`}
            />
          </div>
        ))}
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
        <Button
          type="submit"
          size="lg"
          aria-disabled={pending ? true : undefined}
          aria-busy={pending ? true : undefined}
          aria-describedby={failure ? "request-failure" : pending ? "request-pending" : undefined}
          className={`h-11 px-6 text-base font-semibold ${FOCUS}${pending ? " opacity-60" : ""}`}
        >
          {pending ? <LoaderCircle aria-hidden className="motion-safe:animate-spin" /> : null}
          {messages.request.continue}
        </Button>
      </div>
    </form>
  );
}
