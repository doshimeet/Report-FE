import { useState, type FormEvent } from "react";

import { seedEconomies } from "@/development-dataworkbench/domain/journey";
import { economyNames } from "@/development-dataworkbench/domain/tile-map";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useJourneyStore } from "@/development-dataworkbench/state/journey-store";

import { CountryCombobox } from "./CountryCombobox";
import { JourneyFooter, JourneyForm, JourneyHeading } from "./JourneyParts";

const m = messages.journey;

// Step 2: the country the person represents, picked from suggestions as they type. Continuing puts
// it first in the lens's economies (replacing an earlier pick), where it can still be removed.
export function StepCountry() {
  const answers = useJourneyStore((state) => state.answers);
  const set = useJourneyStore((state) => state.set);
  const setStep = useJourneyStore((state) => state.setStep);
  const [error, setError] = useState(false);
  // The country that was seeded into the economies last time, so a change replaces it.
  const [seeded] = useState(answers.country);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!answers.country) {
      setError(true);
      document.getElementById("journey-country")?.focus();
      return;
    }
    set("economies", seedEconomies(answers.economies, seeded, answers.country));
    setStep(3);
  }

  return (
    <JourneyForm
      onSubmit={submit}
      footer={<JourneyFooter onBack={() => setStep(1)} />}
    >
      <div className="flex max-w-xl flex-col gap-3">
        <JourneyHeading>
          <label htmlFor="journey-country">{m.countryLabel}</label>
        </JourneyHeading>
        <p id="journey-country-hint" className="text-base text-ink-muted">
          {m.countryHint}
        </p>
        <CountryCombobox
          id="journey-country"
          options={economyNames()}
          picked={answers.country}
          onPick={(name) => {
            set("country", name);
            if (name) setError(false);
          }}
          placeholder={m.countryPlaceholder}
          describedBy={
            error
              ? "journey-country-hint journey-country-error"
              : "journey-country-hint"
          }
          invalid={error}
        />
        {error ? (
          <p
            id="journey-country-error"
            className="text-sm font-semibold text-error"
          >
            {m.countryError}
          </p>
        ) : null}
      </div>
    </JourneyForm>
  );
}
