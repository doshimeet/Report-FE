import { X } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). What was just cleared or deleted, with Undo (R-10). It stays over the canvas
// until it is used or dismissed.
export function UndoNote({
  text,
  undoLabel,
  onUndo,
  onDismiss,
}: {
  text: string;
  undoLabel: string;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="absolute inset-x-4 bottom-20 z-10 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 shadow-md"
    >
      <span className="text-sm">{text}</span>
      <Button type="button" size="sm" aria-label={undoLabel} onClick={onUndo} className={FOCUS}>
        {messages.clearCanvas.undo}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={messages.clearCanvas.dismiss}
        onClick={onDismiss}
        className={FOCUS}
      >
        <X aria-hidden />
      </Button>
    </div>
  );
}
