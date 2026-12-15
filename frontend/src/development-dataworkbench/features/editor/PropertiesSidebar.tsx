import { X } from "lucide-react";
import type { ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

/** What is selected on the canvas (a widget or a page), and its properties. */
export interface SelectionContext {
  /** Changes with the selection, so a new one starts at the top of its properties. */
  key: string;
  /** The header: what is selected, for example the widget's title or "Page 2". */
  title: string;
  content: ReactNode;
  /** Clears the selection, which closes the sidebar. */
  onClose: () => void;
}

// Presentational (R-27). The selection's properties, on the right of the canvas (reviewer feedback
// 2026-12-12; it replaces the Properties tab of the left sidebar). It shows only while something is
// selected. From 1024px it sits beside the canvas; below that it lies over it, so the canvas keeps
// its width. PROPOSED (R-35): 20rem wide, as the left sidebar is at its widest.
export function PropertiesSidebar({ context }: { context: SelectionContext }) {
  return (
    <aside
      data-enter="right"
      data-properties
      aria-label={messages.properties.title}
      className="absolute inset-y-0 end-0 z-20 flex w-[min(20rem,calc(100vw-4.5rem))] shrink-0 flex-col border-s border-line bg-page lg:static lg:w-80"
    >
      <div className="flex items-center gap-1 px-4 pt-3 pb-1">
        <p className="me-auto min-w-0 truncate text-[0.9375rem] font-bold text-ink-heading">{context.title}</p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={messages.chat.closeProperties}
          title={messages.chat.closeProperties}
          onClick={context.onClose}
          className="text-ink-muted focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <X aria-hidden className="size-5" />
        </Button>
      </div>
      <div key={context.key} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {context.content}
      </div>
    </aside>
  );
}
