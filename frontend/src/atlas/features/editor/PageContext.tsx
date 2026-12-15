import type { ReactNode } from "react";
import { Plus, Trash2, X, type LucideIcon } from "lucide-react";

import { messages } from "@/atlas/platform/messages";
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
  section,
  live,
  reportMode,
  onClear,
}: {
  page: PageContextModel | null;
  section: string | null;
  live: boolean;
  /** False in freeform, where pages do not exist and nothing needs saying. */
  reportMode: boolean;
  onClear: () => void;
}) {
  if (!reportMode && section === null) return null;
  return (
    <div className="mx-3 mt-3 rounded-xl border border-border bg-tint px-3 py-2.5" data-page-target={page?.index ?? "end"}>
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-xs font-bold text-ink-heading">
          {section !== null
            ? messages.pageContext.addingToSection(section)
            : page ? messages.pageContext.addingTo(page.index + 1) : messages.pageContext.addingToEnd}
        </p>
        {page || section !== null ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={section !== null ? messages.pageContext.clearSection : messages.pageContext.clear}
            onClick={onClear}
            className={`size-6 ${FOCUS}`}
          >
            <X aria-hidden className="size-3.5" />
          </Button>
        ) : null}
      </div>
      {section === null && (!live || !page || !page.room) ? (
        <p className="mt-0.5 text-xs text-ink-muted">
          {page
            ? live ? messages.pageContext.addingHintReflow
              : page.room ? messages.pageContext.roomFor(page.room) : messages.pageContext.addingHintFull
            : messages.pageContext.addingHintNone}
        </p>
      ) : null}
    </div>
  );
}

// Presentational (R-27). The properties while a page is selected as a whole (owner request
// 2026-12-10): the number of pages and widgets and the orientation (`facts`), the document outline
// (`outline`), and the page's actions.
export function PagePanel({
  page,
  canAdd,
  facts,
  outline,
  onAddHere,
  onDelete,
}: {
  page: PageContextModel;
  canAdd: boolean;
  facts: ReactNode;
  outline: ReactNode;
  onAddHere: () => void;
  onDelete: () => void;
}) {
  return (
    <aside className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 pe-8">
          <p className="text-[11px] font-bold tracking-[0.12em] text-primary uppercase">
            {messages.pageContext.ofPages(page.index + 1, page.total)}
          </p>
          <h2 className="text-xl font-extrabold text-ink-heading">{messages.pageContext.title(page.index + 1)}</h2>
        </div>
      </div>

      {facts}

      <div className="-mx-3.5">{outline}</div>

      <div className="grid gap-2">
        <Button type="button" onClick={onAddHere} disabled={!canAdd} className={FOCUS}>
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
