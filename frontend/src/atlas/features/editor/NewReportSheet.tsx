import { useRef } from "react";

import type { RequestFields } from "@/atlas/domain/request";
import { messages } from "@/atlas/platform/messages";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

import { RequestForm } from "./RequestForm";

// Presentational (R-27). The new-report form in a modal sheet from the end edge (Radix Dialog:
// focus trap, Escape, R-21). Focus returns to whatever opened it, also after Continue.
export function NewReportSheet({
  open,
  onOpenChange,
  values,
  onChange,
  onContinue,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  values: RequestFields;
  onChange: <K extends keyof RequestFields>(key: K, value: RequestFields[K]) => void;
  onContinue: () => void;
}) {
  // The control that opened the sheet (the plus button, or "Edit the request"). The sheet has no
  // trigger of its own, so focus is returned to this element by hand (R-21).
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="end"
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
        <SheetTitle className="text-2xl leading-8 font-bold">{messages.request.heading}</SheetTitle>
        <RequestForm
          values={values}
          onChange={onChange}
          onContinue={onContinue}
        />
      </SheetContent>
    </Sheet>
  );
}
