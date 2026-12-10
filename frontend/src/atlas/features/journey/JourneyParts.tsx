import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";

const m = messages.journey;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid";

// The step's one h1. It takes focus when the step opens, so a screen reader hears the new question
// and keyboard users start from the top of the step (R-21).
export function JourneyHeading({
  children,
  intro,
}: {
  children: ReactNode;
  intro?: ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: false });
  }, []);
  return (
    <div className="flex flex-col gap-2">
      <h1
        ref={ref}
        tabIndex={-1}
        className="text-2xl leading-tight font-extrabold tracking-[-0.01em] text-ink-heading outline-none sm:text-3xl"
      >
        {children}
      </h1>
      {intro ? (
        <p className="max-w-2xl text-base text-ink-muted">{intro}</p>
      ) : null}
    </div>
  );
}

// Back (when there is a step before), an optional secondary action beside it, and the main action,
// which submits the step's form.
export function JourneyFooter({
  onBack,
  action = m.continue,
  secondary,
}: {
  onBack?: () => void;
  action?: string;
  secondary?: { label: string; onClick: () => void; icon?: ReactNode };
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
      <div className="flex flex-wrap items-center gap-3">
        {onBack ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onBack}
            className={`h-11 rounded-full px-5 ${FOCUS}`}
          >
            <ArrowLeft aria-hidden className="rtl:rotate-180" />
            {m.back}
          </Button>
        ) : null}
        {secondary ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={secondary.onClick}
            className={`h-11 rounded-full border-navy px-5 font-semibold text-navy ${FOCUS}`}
          >
            {secondary.icon}
            {secondary.label}
          </Button>
        ) : null}
      </div>
      <Button
        type="submit"
        size="lg"
        className={`h-11 rounded-full px-6 text-base font-semibold ${FOCUS}`}
      >
        {action}
        <ArrowRight aria-hidden className="rtl:rotate-180" />
      </Button>
    </div>
  );
}
