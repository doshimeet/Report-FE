import { useState, type FormEvent } from "react";
import { Plus, Sparkles, X } from "lucide-react";
import { cn } from "cn";

import {
  COUNTRY_GROUPS,
  INSTITUTIONS,
  OUTCOME_AREAS,
  REGIONS,
  suggestFilters,
} from "@/development-dataworkbench/domain/journey";
import { economyNames } from "@/development-dataworkbench/domain/tile-map";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useJourneyStore } from "@/development-dataworkbench/state/journey-store";
import { ChoiceChips } from "@/development-dataworkbench/features/editor/ChoiceChips";
import { Button } from "@/components/ui/button";

import { CountryCombobox } from "./CountryCombobox";
import { JourneyFooter, JourneyForm, JourneyHeading } from "./JourneyParts";
import { ToggleChips } from "./ToggleChips";

const m = messages.journey;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid";

type Suggestion = ReturnType<typeof suggestFilters>;

// A removable tag: the name and a cross with its own accessible name.
function Tag({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <li>
      <span className="inline-flex min-h-9 items-center gap-1 rounded-button bg-chosen py-1 ps-3.5 pe-1 text-sm font-semibold text-white">
        {label}
        <button
          type="button"
          aria-label={m.remove(label)}
          onClick={onRemove}
          className={`grid size-7 place-items-center rounded-button hover:bg-white/15 ${FOCUS}`}
        >
          <X aria-hidden className="size-3.5" />
        </button>
      </span>
    </li>
  );
}

function Section({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl bg-tint p-4 sm:p-5", className)}>
      {children}
    </section>
  );
}

// Step 3: the lens. Regions and country groups as chips, economies as tags (the represented country
// first, removable, more can be added, Clear empties them), outcome areas as removable tags with
// "Add more", the WBG institution, and a description that can suggest filters. Suggestions are a
// proposal: they change nothing until "Add these" (R-12). SIMULATED: keyword matching, no AI yet.
export function StepLens() {
  const answers = useJourneyStore((state) => state.answers);
  const set = useJourneyStore((state) => state.set);
  const setStep = useJourneyStore((state) => state.setStep);
  const [showMore, setShowMore] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [status, setStatus] = useState("");

  const available = OUTCOME_AREAS.filter((o) => !answers.outcomes.includes(o));
  const suggestedCount = suggestion
    ? suggestion.regions.length +
      suggestion.groups.length +
      suggestion.outcomes.length +
      suggestion.economies.length
    : 0;

  function suggest() {
    const found = suggestFilters(answers.description, economyNames());
    // Only what is not chosen yet is a suggestion.
    const fresh: Suggestion = {
      regions: found.regions.filter((id) => !answers.regions.includes(id)),
      groups: found.groups.filter((id) => !answers.groups.includes(id)),
      outcomes: found.outcomes.filter((o) => !answers.outcomes.includes(o)),
      economies: found.economies.filter((e) => !answers.economies.includes(e)),
    };
    const count =
      fresh.regions.length +
      fresh.groups.length +
      fresh.outcomes.length +
      fresh.economies.length;
    setSuggestion(count ? fresh : null);
    setStatus(count ? "" : m.suggestNone);
  }

  function applySuggestion() {
    if (!suggestion) return;
    set("regions", [...answers.regions, ...suggestion.regions]);
    set("groups", [...answers.groups, ...suggestion.groups]);
    set("outcomes", [...answers.outcomes, ...suggestion.outcomes]);
    set("economies", [...answers.economies, ...suggestion.economies]);
    setStatus(m.suggestDone(suggestedCount));
    setSuggestion(null);
  }

  const labelOf = (
    list: readonly { id: string; label: string }[],
    id: string,
  ) => list.find((o) => o.id === id)?.label ?? id;

  function submit(event: FormEvent) {
    event.preventDefault();
    setStep(4);
  }

  return (
    <JourneyForm
      onSubmit={submit}
      className="gap-4"
      footer={
        <JourneyFooter
          onBack={() => setStep(2)}
          action={m.build(answers.economies.length)}
        />
      }
    >
      <JourneyHeading intro={m.lensIntro(answers.name.trim())}>
        {m.lensTitle}
      </JourneyHeading>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <Section>
            <ToggleChips
              legend={m.regions}
              options={REGIONS}
              value={answers.regions}
              onChange={(v) => set("regions", v)}
            />
          </Section>
          <Section>
            <ToggleChips
              legend={m.groups}
              options={COUNTRY_GROUPS}
              value={answers.groups}
              onChange={(v) => set("groups", v)}
            />
          </Section>
          <Section>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2
                  id="journey-economies"
                  className="text-xs font-semibold tracking-[0.08em] text-ink-muted uppercase"
                >
                  {m.economies}
                </h2>
                <p className="text-sm text-ink-muted">{m.economiesHint}</p>
              </div>
              {answers.economies.length ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => set("economies", [])}
                  className={`rounded-button text-ink-muted hover:text-ink ${FOCUS}`}
                >
                  {m.economiesClear}
                </Button>
              ) : null}
            </div>
            {answers.economies.length ? (
              <ul
                aria-labelledby="journey-economies"
                className="mb-3 flex flex-wrap gap-2"
              >
                {answers.economies.map((name) => (
                  <Tag
                    key={name}
                    label={name}
                    onRemove={() =>
                      set(
                        "economies",
                        answers.economies.filter((e) => e !== name),
                      )
                    }
                  />
                ))}
              </ul>
            ) : null}
            <div className="max-w-md">
              <CountryCombobox
                id="journey-economy-add"
                label={m.economiesAdd}
                options={economyNames()}
                picked=""
                clearOnPick
                exclude={answers.economies}
                onPick={(name) => {
                  if (name) set("economies", [...answers.economies, name]);
                }}
                placeholder={m.economiesAdd}
              />
            </div>
          </Section>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Section>
            <h2
              id="journey-outcomes"
              className="text-xs font-semibold tracking-[0.08em] text-ink-muted uppercase"
            >
              {m.outcomes}
            </h2>
            <p className="mb-3 text-sm text-ink-muted">{m.outcomesHint}</p>
            <ul aria-labelledby="journey-outcomes" className="flex flex-wrap gap-2">
              {answers.outcomes.map((name) => (
                <Tag
                  key={name}
                  label={name}
                  onRemove={() =>
                    set(
                      "outcomes",
                      answers.outcomes.filter((o) => o !== name),
                    )
                  }
                />
              ))}
              {available.length ? (
                <li>
                  <button
                    type="button"
                    aria-expanded={showMore}
                    aria-controls="journey-outcomes-more"
                    onClick={() => setShowMore((open) => !open)}
                    className={`inline-flex min-h-9 items-center gap-1 rounded-button border border-dashed border-line-strong px-3.5 text-sm font-semibold text-ink-heading hover:bg-tint ${FOCUS}`}
                  >
                    <Plus aria-hidden className="size-4" />
                    {m.outcomesAddMore}
                  </button>
                </li>
              ) : null}
            </ul>
            {showMore && available.length ? (
              <ul
                id="journey-outcomes-more"
                className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3"
              >
                {available.map((name) => (
                  <li key={name}>
                    <button
                      type="button"
                      aria-label={m.outcomeAdd(name)}
                      onClick={() => set("outcomes", [...answers.outcomes, name])}
                      className={`inline-flex min-h-9 items-center gap-1 rounded-button border border-line-strong bg-card px-3.5 text-sm text-ink hover:bg-tint ${FOCUS}`}
                    >
                      <Plus aria-hidden className="size-4" />
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </Section>
          <Section>
            <ChoiceChips
              legend={m.institution}
              legendClassName="text-xs font-semibold tracking-[0.08em] text-ink-muted uppercase"
              options={INSTITUTIONS}
              value={answers.institution}
              onChange={(id) => set("institution", id)}
            />
          </Section>
          <Section>
            <label
              htmlFor="journey-describe"
              className="text-xs font-semibold tracking-[0.08em] text-ink-muted uppercase"
            >
              {m.describeLabel}
            </label>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
              <textarea
                id="journey-describe"
                rows={2}
                value={answers.description}
                placeholder={m.describePlaceholder}
                onChange={(event) => set("description", event.target.value)}
                aria-describedby="journey-suggest-note"
                className={`min-h-12 flex-1 resize-y rounded-xl border border-line-strong bg-card px-4 py-3 text-base text-ink placeholder:text-ink-muted ${FOCUS}`}
              />
              <Button
                type="button"
                size="lg"
                disabled={answers.description.trim() === ""}
                onClick={suggest}
                className={`h-12 shrink-0 rounded-button bg-chosen px-5 font-semibold text-white hover:bg-chosen/90 ${FOCUS}`}
              >
                <Sparkles aria-hidden />
                {m.suggest}
              </Button>
            </div>
            <p id="journey-suggest-note" className="mt-2 text-xs text-ink-muted">
              {m.suggestNote}
            </p>
            {suggestion ? (
              <div className="mt-4 rounded-xl bg-card p-4 text-ink">
                <ul className="mb-3 flex flex-wrap gap-1.5">
                  {[
                    ...suggestion.regions.map((id) => labelOf(REGIONS, id)),
                    ...suggestion.groups.map((id) => labelOf(COUNTRY_GROUPS, id)),
                    ...suggestion.economies,
                    ...suggestion.outcomes,
                  ].map((label) => (
                    <li
                      key={label}
                      className="rounded-full bg-tint px-3 py-1 text-sm font-medium text-ink-heading"
                    >
                      {label}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={applySuggestion}
                    className={`rounded-button ${FOCUS}`}
                  >
                    {m.suggestApply(suggestedCount)}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSuggestion(null)}
                    className={`rounded-button ${FOCUS}`}
                  >
                    {m.suggestDismiss}
                  </Button>
                </div>
              </div>
            ) : null}
            <p
              role="status"
              className="mt-2 text-sm font-medium text-ink-heading empty:hidden"
            >
              {status}
            </p>
          </Section>
        </div>
      </div>
    </JourneyForm>
  );
}
