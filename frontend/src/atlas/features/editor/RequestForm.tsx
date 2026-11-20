import { useRef, useState, type FormEvent } from "react";

import { PERSONAS, REPORT_TYPES, type RequestFields } from "@/atlas/domain/request";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { ChoiceChips } from "./ChoiceChips";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

type TextKey = "audience" | "toneLength" | "economies" | "period";

const TEXT_FIELDS: { key: TextKey; label: string }[] = [
  { key: "audience", label: messages.request.audience },
  { key: "toneLength", label: messages.request.toneLength },
  { key: "economies", label: messages.request.economies },
  { key: "period", label: messages.request.period },
];

// Presentational (R-27): the fields of the new-report form, inside the sheet. Values in, changes and
// Continue out. The only local state is the validation message, which belongs to the form. Every control has a programmatic label (R-22). The
// request is the one required field; its error is tied to the field and focus moves to it.
export function RequestForm({
  values,
  onChange,
  onContinue,
}: {
  values: RequestFields;
  onChange: <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => void;
  onContinue: () => void;
}) {
  const [error, setError] = useState(false);
  const requestRef = useRef<HTMLTextAreaElement>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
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
      <p className="text-[0.8125rem] leading-5 text-ink-muted">{messages.request.sampleHint}</p>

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

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-base text-ink-muted">{messages.request.nothingFetched}</p>
        <Button type="submit" size="lg" className={`h-11 px-6 text-base font-semibold ${FOCUS}`}>
          {messages.request.continue}
        </Button>
      </div>
    </form>
  );
}
