import { Info } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";

import { usePopover } from "./use-popover";

// Presentational (R-27). The disclaimer (design.md section 8) in a small info button at the bottom
// left of the canvas, which opens a popover with the full text. It replaces the footer on the editor,
// so the canvas keeps its height. The text is the shell disclaimer from the catalogue (R-23).
export function InfoPopover() {
  const [popRef, pop] = usePopover();
  return (
    <div ref={popRef} className="absolute bottom-5 left-5 z-30">
      <button
        type="button"
        data-popover-trigger
        aria-haspopup="dialog"
        aria-expanded={pop.open}
        aria-label={messages.editorShell.attributionOpen}
        title={messages.editorShell.attributionOpen}
        onClick={pop.toggle}
        className="grid size-8 place-items-center rounded-full border border-border bg-card/90 text-ink-muted shadow-sm backdrop-blur-md hover:text-ink focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Info aria-hidden className="size-3.5" />
      </button>
      {pop.open ? (
        <div
          role="dialog"
          aria-label={messages.editorShell.attribution}
          className="absolute bottom-11 left-0 w-72 rounded-xl border border-border bg-popover p-3.5 text-[11px] leading-relaxed text-ink shadow-xl"
        >
          <p className="mb-1 font-semibold text-ink-heading">{messages.editorShell.attribution}</p>
          {messages.shell.disclaimer}
        </div>
      ) : null}
    </div>
  );
}
