import type { ReactNode } from "react";
import { Plus, Trash2, X, type LucideIcon } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

/** What the panel shows about the page selected as a whole. Built by the editor hook. */
export interface PageContextModel {
  /** Zero-based. */
  index: number;
  total: number;
  widgets: { id: string; title: string; icon: LucideIcon }[];
  /** The widest preset size that still fits on the page, by name, or null when it is full. */
  room: string | null;
  layoutName: string | null;
  orientation: string;
}

// Presentational (R-27). The line at the top of the Add tab that says where a new widget goes: onto
// the selected page (with the room left on it), or the end of the report. Polite text only; the
// announcement of each add comes from the outline's live region.
export function AddTarget({
  page,
  reportMode,
  onClear,
}: {
  page: PageContextModel | null;
  /** False in freeform, where pages do not exist and nothing needs saying. */
  reportMode: boolean;
  onClear: () => void;
}) {
  if (!reportMode) return null;
  return (
    <div className="mx-3 mt-3 rounded-xl border border-border bg-tint px-3 py-2.5" data-page-target={page?.index ?? "end"}>
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-xs font-bold text-ink-heading">
          {page ? messages.pageContext.addingTo(page.index + 1) : messages.pageContext.addingToEnd}
        </p>
        {page ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={messages.pageContext.clear}
            onClick={onClear}
            className={`size-6 ${FOCUS}`}
          >
            <X aria-hidden className="size-3.5" />
          </Button>
        ) : null}
      </div>
      <p className="mt-0.5 text-xs text-ink-muted">
        {page
          ? page.room
            ? messages.pageContext.roomFor(page.room)
            : messages.pageContext.addingHintFull
          : messages.pageContext.addingHintNone}
      </p>
    </div>
  );
}

// Presentational (R-27). The properties while a page is selected as a whole (owner request
// 2026-12-10): the number of pages and widgets and the orientation (`facts`), the document outline
// (`outline`), and the page's actions.
export function PagePanel({
  page,
  facts,
  address,
  edges,
  outline,
  onAddHere,
  onDelete,
}: {
  page: PageContextModel;
  facts: ReactNode;
  /** Its address in the published application. Left out on the freeform canvas. */
  address?: ReactNode;
  /** The header and footer of the pages. Left out on the freeform canvas, which has no pages. */
  edges?: ReactNode;
  outline: ReactNode;
  onAddHere: () => void;
  onDelete: () => void;
}) {
  return (
    <aside className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
      {/* The header of the panel names the page (owner request 2026-12-29: it was there twice). */}
      <h2 className="sr-only">
        {messages.pageContext.title(page.index + 1)}, {messages.pageContext.ofPages(page.index + 1, page.total)}
      </h2>

      {facts}

      {address}

      {edges}

      <div className="-mx-3.5">{outline}</div>

      <div className="grid gap-2">
        <Button type="button" onClick={onAddHere} disabled={page.room === null} className={FOCUS}>
          <Plus aria-hidden />
          {messages.pageContext.addHere}
        </Button>
        <Button type="button" variant="outline" onClick={onDelete} className={FOCUS}>
          <Trash2 aria-hidden />
          {messages.pageContext.deletePage}
        </Button>
      </div>
    </aside>
  );
}
