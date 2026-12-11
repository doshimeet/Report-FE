import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/router";
import {
  BookOpenText,
  Check,
  SlidersHorizontal,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import {
  VIEWS,
  requestFromJourney,
  type JourneyView,
} from "@/atlas/domain/journey";
import { messages } from "@/atlas/platform/messages";
import { useJourneyStore } from "@/atlas/state/journey-store";
import { useRequestStore } from "@/atlas/state/request-store";
import { useViewStore } from "@/atlas/state/view-store";

import { JourneyFooter, JourneyForm, JourneyHeading } from "./JourneyParts";
import { ROUTES } from "@/atlas/platform/routes";

const m = messages.journey;
const ICONS: Record<JourneyView, LucideIcon> = {
  glance: Zap,
  depth: BookOpenText,
};

// Step 4: how much time the person has, as two cards (radio inputs underneath, R-21). Finishing
// makes the report request from the whole journey and opens the canvas, which loads the report's
// proposed pages straight away (request-store startFromJourney).
export function StepView() {
  const answers = useJourneyStore((state) => state.answers);
  const set = useJourneyStore((state) => state.set);
  const setStep = useJourneyStore((state) => state.setStep);
  const changeLens = useJourneyStore((state) => state.changeLens);
  const startFromJourney = useRequestStore((state) => state.startFromJourney);
  const setReadingView = useViewStore((state) => state.setReadingView);
  const router = useRouter();
  const [error, setError] = useState(false);
  const groupRef = useRef<HTMLFieldSetElement>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!answers.view) {
      setError(true);
      groupRef.current?.querySelector("input")?.focus();
      return;
    }
    startFromJourney(requestFromJourney(answers));
    setReadingView(answers.view);
    void router.push(ROUTES.workspace);
  }

  return (
    <JourneyForm
      onSubmit={submit}
      footer={
        <JourneyFooter
          onBack={() => setStep(3)}
          action={m.finish}
          secondary={{
            label: m.changeLens,
            onClick: changeLens,
            icon: <SlidersHorizontal aria-hidden />,
          }}
        />
      }
    >
      <JourneyHeading intro={m.viewIntro}>{m.viewTitle}</JourneyHeading>
      <fieldset
        ref={groupRef}
        aria-describedby={error ? "journey-view-error" : undefined}
        className="min-w-0"
      >
        <legend className="sr-only">{m.viewLegend}</legend>
        <div className="grid gap-4 md:grid-cols-2">
          {VIEWS.map((view) => {
            const Icon = ICONS[view];
            const checked = answers.view === view;
            return (
              <label key={view} className="relative flex">
                <input
                  type="radio"
                  name="journey-view"
                  value={view}
                  checked={checked}
                  onChange={() => {
                    set("view", view);
                    setError(false);
                  }}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "flex w-full cursor-pointer flex-col gap-3 rounded-2xl border-2 p-5 transition-colors sm:gap-4 sm:p-6",
                    "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-focus-visible:outline-solid",
                    checked
                      ? "border-navy bg-card"
                      : "border-transparent bg-tint hover:border-line-strong/40",
                  )}
                >
                  <span className="flex items-start justify-between">
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-12 place-items-center rounded-2xl",
                        checked ? "bg-navy text-white" : "bg-card text-primary",
                      )}
                    >
                      <Icon className="size-6" />
                    </span>
                    {checked ? (
                      <span
                        aria-hidden
                        className="grid size-6 place-items-center rounded-full bg-navy text-white"
                      >
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                    ) : (
                      <span
                        aria-hidden
                        className="size-6 rounded-full border-2 border-line-strong"
                      />
                    )}
                  </span>
                  <span className="text-xl font-extrabold sm:text-2xl tracking-[-0.02em] text-ink-heading">
                    {m.views[view].label}
                  </span>
                  <span className="text-base leading-relaxed text-ink-muted">
                    {m.views[view].description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {error ? (
          <p
            id="journey-view-error"
            className="mt-3 text-sm font-semibold text-error"
          >
            {m.viewError}
          </p>
        ) : null}
      </fieldset>
    </JourneyForm>
  );
}
