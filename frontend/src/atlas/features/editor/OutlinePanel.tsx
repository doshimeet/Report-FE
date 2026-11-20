import { useEffect, useId, useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Trash2,
  type LucideIcon,
} from "lucide-react";

import type { OutlineGroup, OutlineItem } from "@/atlas/domain/outline";
import type { WidgetKind } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";

type Direction = "up" | "down";
type Control = "main" | "up" | "down" | "toggle" | "delete";

// Visible focus (R-21). shadcn's own ring is a 50% tint, so add a solid outline. `outline-none` in
// the shadcn base also clears the width, so the solid style is restated.
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The outline mirrors the canvas as a list, with keyboard reordering and
// visibility toggles (R-17). The canvas is not the accessible path, this is.
//
// Disabled move buttons use `aria-disabled`, not the `disabled` attribute: a disabled button cannot
// hold focus, so moving a widget to the end would drop focus to the page. With aria-disabled the
// button stays focusable, a press does nothing but announce why, and a description names the reason.
export function OutlinePanel({
  groups,
  selectedId,
  announcement,
  iconFor,
  onSelect,
  onMove,
  onToggleHidden,
  onDelete,
  removedNotice,
  onDeletePage,
  onUndo,
}: {
  groups: OutlineGroup[];
  selectedId: string | null;
  /** Text for the polite live region. One new text per action (R-19). */
  announcement: string;
  iconFor: (kind: WidgetKind) => LucideIcon;
  /** Select the widget and bring it into view on the canvas. */
  onSelect: (id: string) => void;
  onMove: (id: string, direction: Direction) => void;
  onToggleHidden: (id: string) => void;
  /** Delete one widget. Undoable (R-10). */
  onDelete: (id: string) => void;
  /** Delete every widget on a page (undoable). */
  onDeletePage: (pageNumber: number, ids: string[]) => void;
  /** Text of the last delete ("Deleted: ..."), or null when there is nothing to undo. */
  removedNotice: string | null;
  onUndo: () => void;
}) {
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const helpId = `${baseId}-help`;
  const rootRef = useRef<HTMLElement>(null);
  const pendingFocus = useRef<{ id: string; control: Control } | null>(null);
  const count = groups.reduce((sum, group) => sum + group.items.length, 0);

  // Focus restoration. Moving a widget reorders the list, and React moves or remounts the rows
  // (a widget that changes page is a different group), which drops DOM focus. The action records
  // which control was used, and after the next commit focus goes back to the same control of the
  // same widget. The record is always cleared, so it can never steal focus later.
  useEffect(() => {
    const pending = pendingFocus.current;
    if (!pending) return;
    pendingFocus.current = null;
    const target = rootRef.current?.querySelector<HTMLElement>(
      `[data-outline-id="${CSS.escape(pending.id)}"][data-outline-control="${pending.control}"]`
    );
    if (target && document.activeElement !== target) target.focus();
  });

  function act(id: string, control: Control, run: () => void) {
    pendingFocus.current = { id, control };
    run();
  }

  function renderItem(item: OutlineItem) {
    const Icon = iconFor(item.kind);
    const title = item.title || messages.widget.untitled;
    const selected = item.id === selectedId;
    const atStart = item.position === 1;
    const atEnd = item.position === item.total;
    const upReason = `${baseId}-${item.id}-up`;
    const downReason = `${baseId}-${item.id}-down`;
    const iconButton =
      "size-7 aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-transparent " +
      FOCUS;

    return (
      <li
        key={item.id}
        data-selected={selected}
        className="flex items-center gap-1 rounded-md border-s-4 border-transparent ps-1 data-[selected=true]:border-ring data-[selected=true]:bg-accent"
      >
        <button
          type="button"
          data-outline-id={item.id}
          data-outline-control="main"
          aria-current={selected ? "true" : undefined}
          aria-describedby={helpId}
          onClick={() => act(item.id, "main", () => onSelect(item.id))}
          onKeyDown={(event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || !event.altKey) return;
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            const direction: Direction = event.key === "ArrowUp" ? "up" : "down";
            act(item.id, "main", () => onMove(item.id, direction));
          }}
          className={`flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-sm px-1 text-start text-sm ${
            selected ? "font-semibold" : "font-medium"
          } ${FOCUS}`}
        >
          <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{title}</span>
          {item.hidden ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-border bg-card px-1.5 py-0.5 text-xs font-medium text-foreground">
              <EyeOff aria-hidden className="size-3" />
              {messages.outline.hiddenChip}
            </span>
          ) : null}
          <span className="sr-only">
            {messages.outline.position(item.position, item.total)}
          </span>
        </button>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          data-outline-id={item.id}
          data-outline-control="up"
          aria-disabled={atStart}
          aria-describedby={atStart ? upReason : undefined}
          aria-label={messages.outline.moveUp(title)}
          onClick={() => act(item.id, "up", () => onMove(item.id, "up"))}
          className={iconButton}
        >
          <ArrowUp aria-hidden />
        </Button>
        {atStart ? (
          <span id={upReason} className="sr-only">
            {messages.outline.atStart}
          </span>
        ) : null}

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          data-outline-id={item.id}
          data-outline-control="down"
          aria-disabled={atEnd}
          aria-describedby={atEnd ? downReason : undefined}
          aria-label={messages.outline.moveDown(title)}
          onClick={() => act(item.id, "down", () => onMove(item.id, "down"))}
          className={iconButton}
        >
          <ArrowDown aria-hidden />
        </Button>
        {atEnd ? (
          <span id={downReason} className="sr-only">
            {messages.outline.atEnd}
          </span>
        ) : null}

        {/* The name flips with the state, so there is no aria-pressed (one or the other). */}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          data-outline-id={item.id}
          data-outline-control="toggle"
          aria-label={item.hidden ? messages.outline.show(title) : messages.outline.hide(title)}
          onClick={() => act(item.id, "toggle", () => onToggleHidden(item.id))}
          className={`size-7 ${FOCUS}`}
        >
          {item.hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          data-outline-id={item.id}
          data-outline-control="delete"
          aria-label={messages.outline.remove(title)}
          onClick={() => {
            // The row is about to go: focus moves to its neighbour so it is not dropped to the page.
            const ids = groups.flatMap((group) => group.items.map((entry) => entry.id));
            const at = ids.indexOf(item.id);
            const neighbour = ids[at + 1] ?? ids[at - 1];
            if (neighbour) pendingFocus.current = { id: neighbour, control: "main" };
            onDelete(item.id);
          }}
          className={`size-7 ${FOCUS}`}
        >
          <Trash2 aria-hidden />
        </Button>
      </li>
    );
  }

  return (
    <section
      ref={rootRef}
      aria-labelledby={headingId}
      className="flex min-h-48 flex-1 flex-col gap-2 border-t border-border p-4"
    >
      <h2 id={headingId} className="text-xl font-semibold">
        {messages.outline.title}
      </h2>
      <p id={helpId} className="text-xs text-muted-foreground">
        {messages.outline.instructions}
      </p>

      {removedNotice !== null ? (
        <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted px-2 py-1 text-sm">
          <span className="min-w-0 truncate">{removedNotice}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onUndo}
            className={FOCUS}
          >
            {messages.outline.undo}
          </Button>
        </div>
      ) : null}

      {/* With no rows there is nothing to scroll, so the region does not scroll: a scroll region with
          no focusable content fails axe (scrollable-region-focusable) when the pane is short. */}
      <div className={`-mx-1 min-h-0 flex-1 px-1 ${count === 0 ? "" : "overflow-y-auto"}`}>
        {count === 0 ? (
          <p className="text-sm text-muted-foreground">{messages.outline.empty}</p>
        ) : (
          groups.map((group) => {
            const headingTextId = `${baseId}-group-${group.id}`;
            return (
              <div key={group.id} className="mb-3 last:mb-0">
                {group.pageNumber === null ? null : (
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <h3 id={headingTextId} className="text-sm font-semibold">
                      {messages.outline.pageHeading(group.pageNumber)}
                    </h3>
                    {group.items.length > 0 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={messages.outline.removePage(
                          group.pageNumber,
                          messages.layout.widgets(group.items.length)
                        )}
                        onClick={() => {
                          // Focus goes to the nearest widget outside this page, if any.
                          const ids = group.items.map((entry) => entry.id);
                          const others = groups
                            .flatMap((g) => g.items)
                            .filter((entry) => !ids.includes(entry.id));
                          const first = group.items[0].position;
                          const near =
                            others.find((entry) => entry.position > first) ??
                            others[others.length - 1];
                          if (near) pendingFocus.current = { id: near.id, control: "main" };
                          onDeletePage(group.pageNumber as number, ids);
                        }}
                        className={`size-7 ${FOCUS}`}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    ) : null}
                  </div>
                )}
                {group.items.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{messages.outline.pageEmpty}</p>
                ) : (
                  <ol
                    aria-label={
                      group.pageNumber === null ? messages.outline.flatLabel : undefined
                    }
                    aria-labelledby={group.pageNumber === null ? undefined : headingTextId}
                    className="grid grid-cols-1 gap-1"
                  >
                    {group.items.map(renderItem)}
                  </ol>
                )}
              </div>
            );
          })
        )}
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </section>
  );
}
