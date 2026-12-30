import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

const m = messages.journey;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid";

// As compact as the canvas dock's buttons, with squarer corners (owner request 2026-12-20). PROPOSED (R-35):
// 32px high, 44px on a touch screen.
const ACTION = "h-8 rounded-button px-3 text-[0.8125rem] pointer-coarse:h-11";

// The step's one h1. It takes focus when the step opens, so a screen reader hears the new question
// and keyboard users start from the top of the step (R-21).
// Embedded in a page that has its own h1 (the home page), the heading is an h2 and takes focus only
// after Back or Continue, so loading the page never moves focus into it.
export function JourneyHeading({
  children,
  intro,
  level = 1,
  focusOnMount = true,
  compact = false,
}: {
  children: ReactNode;
  intro?: ReactNode;
  level?: 1 | 2;
  focusOnMount?: boolean;
  /** Smaller, for a step inside a card. */
  compact?: boolean;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusOnMount) ref.current?.focus({ preventScroll: false });
  }, [focusOnMount]);
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className="flex flex-col gap-2">
      <Heading
        ref={ref}
        tabIndex={-1}
        className={`leading-tight text-ink-heading outline-none ${compact ? "text-xl font-semibold" : "text-2xl font-extrabold tracking-[-0.01em] sm:text-3xl"}`}
      >
        {children}
      </Heading>
      {intro ? (
        <p className="max-w-2xl text-base text-ink-muted">{intro}</p>
      ) : null}
    </div>
  );
}

// A step's frame: the form fills the card, its questions scroll inside it when the screen is short
// and the footer stays in view, so a step never runs past one screen (owner request 2026-12-10).
// With `inPage`, the step is part of the page instead: no scroll box or padding of its own (the
// guided report, owner request 2026-12-15).
export function JourneyForm({
  onSubmit,
  footer,
  className,
  inPage = false,
  children,
}: {
  onSubmit: (event: FormEvent) => void;
  footer: ReactNode;
  className?: string;
  inPage?: boolean;
  children: ReactNode;
}) {
  return (
    <form noValidate onSubmit={onSubmit} className={inPage ? "flex flex-col gap-8" : "flex min-h-0 flex-1 flex-col"}>
      <div
        className={`flex flex-col ${inPage ? "" : "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-4 sm:px-8 sm:pt-6 lg:px-10"} ${className ?? "gap-6 sm:gap-8"}`}
      >
        {children}
      </div>
      {footer}
    </form>
  );
}

// Back (when there is a step before), an optional secondary action beside it, and the main action,
// which submits the step's form. With `pending`, the main action is under way (owner request
// 2026-12-11): it shows a spinner and the pending text, takes no second press (aria-disabled keeps
// focus on it), Back waits too, and the text is said politely (R-19). The spinner turns only under
// motion-safe; the words carry the state either way (R-20).
export function JourneyFooter({
  onBack,
  action = m.continue,
  secondary,
  pending,
  inPage = false,
}: {
  onBack?: () => void;
  action?: string;
  secondary?: { label: string; onClick: () => void; icon?: ReactNode };
  pending?: string;
  /** The footer of a step that is part of the page: no side padding of its own. */
  inPage?: boolean;
}) {
  return (
    <div
      className={`flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border ${inPage ? "pt-5" : "px-5 py-3 sm:px-8 sm:py-4 lg:px-10"}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        {onBack ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onBack}
            disabled={Boolean(pending)}
            className={`${ACTION} ${FOCUS}`}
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
            className={`${ACTION} border-chosen font-semibold text-ink-heading ${FOCUS}`}
          >
            {secondary.icon}
            {secondary.label}
          </Button>
        ) : null}
      </div>
      <Button
        type="submit"
        size="lg"
        aria-disabled={pending ? true : undefined}
        onClick={(event) => {
          if (pending) event.preventDefault();
        }}
        className={`${ACTION} font-semibold aria-disabled:opacity-80 ${FOCUS}`}
      >
        {pending ? (
          <>
            <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
            {pending}
          </>
        ) : (
          <>
            {action}
            <ArrowRight aria-hidden className="rtl:rotate-180" />
          </>
        )}
      </Button>
      <p role="status" className="sr-only">
        {pending ?? ""}
      </p>
    </div>
  );
}
