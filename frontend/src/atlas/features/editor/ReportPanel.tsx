import type { ReactNode } from "react";
import { X } from "lucide-react";

import { messages } from "@/atlas/platform/messages";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The panel on the right of the canvas: 20rem, the properties of what is
// selected (owner request 2026-12-10): a page shows the report's pages, widgets, orientation and
// document outline; a widget shows its own properties. It shows only while something is selected,
// and Close clears the selection. (The Outline and Properties tabs are gone: the outline is part of
// a page's properties.) Closed, the width goes to 0 and the panel is `inert`, so its controls leave
// the tab order and the accessibility tree. The width change is a transition only under
// `motion-safe`. PROPOSED sizes (R-35).
export function ReportPanel({
  id,
  open,
  children,
  onClose,
}: {
  id: string;
  open: boolean;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <aside
      id={id}
      aria-label={messages.outline.paneLabel}
      inert={!open}
      style={{ width: open ? "20rem" : 0 }}
      className="z-20 flex shrink-0 flex-col overflow-hidden bg-page motion-safe:transition-[width] motion-safe:duration-300"
      data-open={open}
    >
      <div className="relative flex min-h-0 w-[20rem] flex-1 flex-col">
        <button
          type="button"
          onClick={onClose}
          aria-label={messages.editorShell.closePanel}
          title={messages.editorShell.closePanel}
          className={`absolute end-2 top-2 z-10 inline-flex size-8 items-center justify-center rounded-full text-ink-muted hover:bg-black/5 hover:text-ink ${FOCUS}`}
        >
          <X aria-hidden className="size-4" />
        </button>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </aside>
  );
}
