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

// Presentational (R-27). The Properties tab while a page is selected as a whole: its widgets (each
// selects that widget), its details and its actions.
export function PagePanel({
  page,
  onSelectWidget,
  onAddHere,
  onDelete,
  onClear,
}: {
  page: PageContextModel;
  onSelectWidget: (id: string) => void;
  onAddHere: () => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  const details: [string, string][] = [
    [messages.pageContext.widgetCount, String(page.widgets.length)],
    [messages.pageContext.room, page.room ?? messages.pageContext.roomNone],
    [messages.pageContext.layout, page.layoutName ?? messages.pageContext.layoutNone],
    [messages.pageContext.orientation, page.orientation],
  ];
  return (
    <aside className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-[0.12em] text-primary uppercase">
            {messages.pageContext.ofPages(page.index + 1, page.total)}
          </p>
          <h2 className="text-xl font-extrabold text-ink-heading">{messages.pageContext.title(page.index + 1)}</h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={messages.pageContext.clear}
          onClick={onClear}
          className={FOCUS}
        >
          <X aria-hidden />
        </Button>
      </div>

      <section aria-labelledby="page-panel-widgets" className="grid gap-2">
        <h3 id="page-panel-widgets" className="text-[11px] font-bold tracking-[0.12em] text-primary uppercase">
          {messages.pageContext.widgetsHeading}
        </h3>
        {page.widgets.length === 0 ? (
          <p className="text-sm text-ink-muted">{messages.pageContext.noWidgets}</p>
        ) : (
          <ul className="grid gap-1">
            {page.widgets.map(({ id, title, icon: Icon }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-label={messages.pageContext.selectWidget(title)}
                  onClick={() => onSelectWidget(id)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-sm text-ink transition-colors hover:bg-tint-hover ${FOCUS}`}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-md bg-tint text-primary">
                    <Icon aria-hidden className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="page-panel-details" className="grid gap-2">
        <h3 id="page-panel-details" className="text-[11px] font-bold tracking-[0.12em] text-primary uppercase">
          {messages.pageContext.detailsHeading}
        </h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {details.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-ink-muted">{term}</dt>
              <dd className="text-end font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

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
