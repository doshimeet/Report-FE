import { useRef } from "react";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";

import type { RequestFields } from "@/development-dataworkbench/domain/request";
import { editReport } from "@/development-dataworkbench/live/backend";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

import { ClarifyStep } from "./ClarifyStep";
import { RequestForm } from "./RequestForm";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The new-report flow in a centred modal: the request, then the clarifying
// questions (Radix Dialog: focus trap, Escape, R-21). Focus returns to whatever opened it, also after
// Continue. The guided report is a flow of its own (/guided, owner request 2026-12-10): a link here
// opens it, and both fill in the same request values.
export function NewReportSheet({
  open,
  onOpenChange,
  values,
  onChange,
  step,
  onContinue,
  onClear,
  action,
  onBack,
  onConfirm,
  pending,
  failure,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  values: RequestFields;
  onChange: <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => void;
  step: "request" | "clarify";
  /** Request step done: make the report (or ask the clarifying questions, when they are on). */
  onContinue: () => void;
  onClear: () => void;
  action: string;
  onBack: () => void;
  /** Questions done (or skipped): create the report and show the canvas. */
  onConfirm: () => void;
  /** What goes on while the report is made. */
  pending?: string | null;
  /** Why the last Continue did not make the report. */
  failure?: string | null;
}) {
  // The control that opened the sheet (the plus button, or "Edit the request"). The sheet has no
  // trigger of its own, so focus is returned to this element by hand (R-21).
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="center"
        aria-describedby={undefined}
        className="gap-4 p-6"
        onOpenAutoFocus={() => {
          // Runs before focus moves into the sheet, so the active element is still the opener.
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener.current?.isConnected) opener.current.focus();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pe-8">
          <SheetTitle className="text-2xl leading-8 font-bold">
            {step === "request" ? messages.request.heading : messages.clarify.heading}
          </SheetTitle>
          {step === "request" ? (
            <Link
              href={ROUTES.guided}
              // With a report open, the steps start from it.
              onClick={() => void editReport()}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-button border border-line bg-page px-3 text-sm font-semibold text-ink-heading hover:bg-tint-hover ${FOCUS}`}
            >
              <MessagesSquare aria-hidden className="size-4" />
              {messages.guidedFlow.openFlow}
            </Link>
          ) : null}
        </div>
        {step === "request" ? (
          <RequestForm
            values={values}
            onChange={onChange}
            onContinue={onContinue}
            onClear={onClear}
            action={action}
            pending={pending}
            failure={failure}
          />
        ) : (
          <ClarifyStep fields={values} onBack={onBack} onConfirm={onConfirm} />
        )}
      </SheetContent>
    </Sheet>
  );
}
