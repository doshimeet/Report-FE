import { useMemo, useState, type FormEvent } from "react";
import { Send } from "lucide-react";

import type { ClarifyOption, Resolution } from "@/development-dataworkbench/domain/clarify";
// FIXTURE until the step reads the questions from the intake (B3) instead of making them here.
import { buildQuestions, resolveEconomies } from "@/development-dataworkbench/demo/clarify";
import type { RequestFields } from "@/development-dataworkbench/domain/request";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const m = messages.clarify;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

interface Line {
  role: "assistant" | "user";
  text: string;
}

// Presentational apart from its own conversation state (R-27). Step 2 of the new-report modal:
// a short chat that asks the clarifying questions and shows each name resolved to a source code.
// FIXTURE: the questions and codes come from domain/clarify.ts, not from a backend.
export function ClarifyStep({
  fields,
  onBack,
  onConfirm,
}: {
  fields: RequestFields;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const questions = useMemo(() => buildQuestions(fields), [fields]);
  const economies = useMemo(() => resolveEconomies(fields.economies), [fields.economies]);
  const [answers, setAnswers] = useState<Record<string, ClarifyOption>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");

  const current = questions.find((q) => !answers[q.id]);
  const done = current === undefined;

  const indicator = answers.indicator;
  const resolutions: Resolution[] = [
    ...economies,
    ...(indicator?.code
      ? [{ type: "indicator" as const, name: indicator.label, code: indicator.code }]
      : []),
  ];

  function answer(option: ClarifyOption) {
    if (!current) return;
    setAnswers((prev) => ({ ...prev, [current.id]: option }));
    setLines((prev) => [
      ...prev,
      { role: "assistant", text: current.prompt },
      { role: "user", text: option.label },
    ]);
  }

  function send(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (text === "") return;
    setLines((prev) => [...prev, { role: "user", text }, { role: "assistant", text: m.reply }]);
    setDraft("");
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-base text-ink-muted">{m.intro}</p>

      <div
        role="log"
        aria-live="polite"
        aria-label={m.heading}
        className="flex max-h-72 flex-col gap-3 overflow-y-auto rounded-lg border border-line bg-page p-3"
      >
        {lines.map((line, index) => (
          <p
            key={index}
            className={
              line.role === "user"
                ? "ms-8 rounded-lg bg-tint px-3 py-2 text-sm text-ink-heading"
                : "me-8 rounded-lg bg-card px-3 py-2 text-sm"
            }
          >
            <span className="sr-only">{line.role === "user" ? m.you : m.assistant}: </span>
            {line.text}
          </p>
        ))}
        {current ? (
          <div className="me-8 flex flex-col gap-2 rounded-lg bg-card px-3 py-2">
            <p className="text-sm font-semibold" id="clarify-question">
              {current.prompt}
            </p>
            <div role="group" aria-labelledby="clarify-question" className="flex flex-wrap gap-2">
              {current.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => answer(option)}
                  className={`min-h-11 rounded-button border border-line-strong bg-card px-4 text-start text-sm hover:bg-tint-hover ${FOCUS}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="me-8 rounded-lg bg-card px-3 py-2 text-sm">{m.allDone}</p>
        )}
      </div>

      {resolutions.length > 0 ? (
        <section aria-labelledby="clarify-resolved">
          <h3 id="clarify-resolved" className="mb-2 text-[0.8125rem] font-semibold text-ink-muted">
            {m.resolvedHeading}
          </h3>
          <ul className="flex flex-wrap gap-2">
            {resolutions.map((r) => (
              <li
                key={`${r.type}-${r.name}`}
                className="inline-flex items-center gap-1.5 rounded-sm border border-line bg-card px-2 py-1 text-xs"
              >
                <span className="text-ink-muted">{r.type === "economy" ? m.economy : m.indicator}</span>
                <span className="font-medium">{r.name}</span>
                <span aria-hidden>→</span>
                <span className="font-mono font-semibold">{r.code || m.unresolved}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <form onSubmit={send} className="flex flex-col gap-1">
        <Label htmlFor="clarify-input" className="text-[0.8125rem] font-semibold text-ink-muted">
          {m.inputLabel}
        </Label>
        <div className="flex gap-2">
          <Input
            id="clarify-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={m.inputPlaceholder}
            className={`h-11 text-base ${FOCUS}`}
          />
          <Button type="submit" size="icon" aria-label={m.send} className="size-11 shrink-0">
            <Send aria-hidden />
          </Button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="ghost" onClick={onBack} className={`h-11 ${FOCUS}`}>
          {m.back}
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {done ? null : (
            <Button type="button" variant="outline" onClick={onConfirm} className={`h-11 ${FOCUS}`}>
              {m.skip}
            </Button>
          )}
          <Button
            type="button"
            size="lg"
            disabled={!done}
            onClick={onConfirm}
            className={`h-11 px-6 text-base font-semibold ${FOCUS}`}
          >
            {m.confirm}
          </Button>
        </div>
      </div>
    </div>
  );
}
