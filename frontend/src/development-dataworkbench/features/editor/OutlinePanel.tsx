import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FilePlus2,
  GripVertical,
  Trash2,
  type LucideIcon,
} from "lucide-react";

import type { OutlineGroup, OutlineItem } from "@/development-dataworkbench/domain/outline";
import type { WidgetKind } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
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
  selectedPage = null,
  onSelectPage,
  onUndo,
  onAddPage,
  onMovePage,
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
  /** The page selected as a whole (zero-based), or null. */
  selectedPage?: number | null;
  /** Select the page (or clear it when it is already selected). Zero-based index. */
  onSelectPage?: (index: number) => void;
  /** Text of the last delete ("Deleted: ..."), or null when there is nothing to undo. */
  removedNotice: string | null;
  onUndo: () => void;
  /** Add one blank page at the end. */
  onAddPage: () => void;
  /** Move a whole page to a new position. Zero-based indexes. */
  onMovePage?: (from: number, to: number) => void;
}) {
  const baseId = useId();
  const helpId = `${baseId}-help`;
  const rootRef = useRef<HTMLDivElement>(null);
  // Dragging a page card by its grip: which page is being dragged, and which card it is over (the drop
  // target). The up and down buttons on the card are the keyboard path (R-21).
  const [dragPage, setDragPage] = useState<number | null>(null);
  const [overPage, setOverPage] = useState<number | null>(null);
  const PAGE_MIME = "application/x-dataworkbench-page";
  const pageCount = groups.filter((group) => group.pageNumber !== null).length;
  function endDrag() {
    setDragPage(null);
    setOverPage(null);
  }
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
        className={`group relative flex items-center gap-0.5 rounded-md border-s-2 border-transparent ps-1 transition-colors hover:bg-card hover:shadow-2xs data-[selected=true]:border-primary data-[selected=true]:bg-tint ${
          item.hidden ? "opacity-60" : ""
        }`}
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

        {/* The row actions show on hover and whenever focus is inside the row, so the keyboard
            path is never hidden (R-21). */}
        <div className="absolute end-1 top-1/2 flex -translate-y-1/2 items-center gap-0 rounded bg-card/95 ps-1 opacity-0 shadow-xs transition-opacity focus-within:opacity-100 group-hover:opacity-100">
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
        </div>
      </li>
    );
  }

  return (
    <div className="flex min-w-0 flex-col" aria-labelledby={`${baseId}-title`} role="region">
      <div className="flex items-center justify-between px-3.5 pt-3 pb-2">
        <div className="flex items-center gap-1.5">
          <h2 id={`${baseId}-title`} className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
            {messages.editorShell.layersTitle}
          </h2>
          {/* The long instructions moved into this tooltip (shown on hover and on keyboard focus). The
              full text is still read by screen readers through `helpId`. */}
          <div className="group/tip relative">
            <button
              type="button"
              aria-label={messages.editorShell.layersHelp}
              aria-describedby={helpId}
              className={`grid size-4 place-items-center rounded-full bg-muted text-[10px] font-bold text-ink-muted hover:bg-tint hover:text-primary ${FOCUS}`}
            >
              ?
            </button>
            <p
              id={helpId}
              className="pointer-events-none absolute start-0 top-6 z-50 hidden w-56 rounded-lg bg-navy p-2.5 text-[11px] leading-relaxed font-normal tracking-normal text-white normal-case shadow-xl group-focus-within/tip:block group-hover/tip:block"
            >
              {messages.outline.instructions}
            </p>
          </div>
        </div>
      </div>

      <div ref={rootRef} className="flex min-w-0 flex-col gap-3 px-2.5 pb-6">
        {removedNotice !== null ? (
          <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted px-2 py-1 text-sm">
            <span className="min-w-0 truncate">{removedNotice}</span>
            <Button type="button" variant="outline" size="sm" onClick={onUndo} className={FOCUS}>
              {messages.outline.undo}
            </Button>
          </div>
        ) : null}

        {count === 0 ? (
          <p className="py-6 text-center text-xs text-ink-muted">{messages.outline.empty}</p>
        ) : (
          groups.map((group) => {
            const headingTextId = `${baseId}-group-${group.id}`;
            const pageSelected = group.pageNumber !== null && selectedPage === group.pageNumber - 1;
            return (
              <div
                key={group.id}
                data-page-card={group.pageNumber !== null ? "" : undefined}
                onDragOver={(event: DragEvent) => {
                  if (dragPage === null || group.pageNumber === null) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  if (overPage !== group.pageNumber - 1) setOverPage(group.pageNumber - 1);
                }}
                onDrop={(event: DragEvent) => {
                  if (dragPage === null || group.pageNumber === null) return;
                  event.preventDefault();
                  const target = group.pageNumber - 1;
                  endDrag();
                  if (target !== dragPage) onMovePage?.(dragPage, target);
                }}
                className={`group/page rounded-2xl border p-2 transition-colors ${
                  pageSelected ? "border-primary/40 bg-tint/60" : "border-border bg-card"
                } ${
                  group.pageNumber !== null && overPage === group.pageNumber - 1 && dragPage !== overPage
                    ? "ring-2 ring-primary"
                    : ""
                } ${group.pageNumber !== null && dragPage === group.pageNumber - 1 ? "opacity-50" : ""}`}
              >
                {group.pageNumber === null ? null : (
                  <div className="mb-1.5 flex items-center justify-between gap-2 px-1.5 py-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {onMovePage ? (
                        // The grip: drag the page card over the others to change its position. A
                        // pointer path; the buttons on the card do the same from the keyboard.
                        <span
                          draggable
                          aria-hidden
                          title={messages.canvas.dragPage(group.pageNumber)}
                          onDragStart={(event: DragEvent) => {
                            const from = (group.pageNumber as number) - 1;
                            event.dataTransfer.setData(PAGE_MIME, String(from));
                            event.dataTransfer.effectAllowed = "move";
                            const card = (event.currentTarget as HTMLElement).closest("[data-page-card]");
                            if (card) event.dataTransfer.setDragImage(card, 16, 16);
                            setDragPage(from);
                          }}
                          onDragEnd={endDrag}
                          className="-ms-1 flex cursor-grab touch-none items-center text-ink-muted hover:text-ink active:cursor-grabbing"
                        >
                          <GripVertical className="size-3.5" />
                        </span>
                      ) : null}
                      <span
                        aria-hidden
                        className={`size-1.5 rounded-full ${pageSelected ? "bg-primary" : "bg-border"}`}
                      />
                      <h3
                        id={headingTextId}
                        className={`truncate text-xs font-semibold ${pageSelected ? "text-ink-heading" : "text-ink"}`}
                      >
                        {messages.outline.pageHeading(group.pageNumber)}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1">
                      {onMovePage ? (
                        // The page move arrows show on hover and whenever focus is inside the card, so
                        // the title keeps its room and the keyboard path is never hidden (R-21).
                        <span className="flex items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover/page:opacity-100">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-disabled={group.pageNumber === 1}
                            aria-label={messages.canvas.movePageUp(group.pageNumber)}
                            onClick={() => {
                              if (group.pageNumber !== 1) {
                                onMovePage((group.pageNumber as number) - 1, (group.pageNumber as number) - 2);
                              }
                            }}
                            className={`size-6 text-ink-muted aria-disabled:cursor-default aria-disabled:opacity-40 ${FOCUS}`}
                          >
                            <ArrowUp aria-hidden />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-disabled={group.pageNumber === pageCount}
                            aria-label={messages.canvas.movePageDown(group.pageNumber)}
                            onClick={() => {
                              if (group.pageNumber !== pageCount) {
                                onMovePage((group.pageNumber as number) - 1, group.pageNumber as number);
                              }
                            }}
                            className={`size-6 text-ink-muted aria-disabled:cursor-default aria-disabled:opacity-40 ${FOCUS}`}
                          >
                            <ArrowDown aria-hidden />
                          </Button>
                        </span>
                      ) : null}
                      {onSelectPage ? (
                        <button
                          type="button"
                          aria-pressed={pageSelected}
                          aria-label={messages.canvas.selectPage(group.pageNumber)}
                          onClick={() => onSelectPage((group.pageNumber as number) - 1)}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${FOCUS} ${
                            pageSelected
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-ink-muted hover:bg-accent"
                          }`}
                        >
                          {pageSelected ? messages.editorShell.active : messages.canvas.selectPageShort}
                        </button>
                      ) : null}
                      {group.items.length > 0 || group.pageNumber === groups.length ? (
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
                            const first = group.items[0]?.position ?? 0;
                            const near =
                              others.find((entry) => entry.position > first) ??
                              others[others.length - 1];
                            if (near) pendingFocus.current = { id: near.id, control: "main" };
                            onDeletePage(group.pageNumber as number, ids);
                          }}
                          className={`size-6 text-ink-muted hover:bg-error-bg hover:text-error ${FOCUS}`}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                )}
                {group.items.length === 0 ? (
                  <p className="px-1.5 text-xs text-ink-muted">{messages.outline.pageEmpty}</p>
                ) : (
                  <ol
                    aria-label={group.pageNumber === null ? messages.outline.flatLabel : undefined}
                    aria-labelledby={group.pageNumber === null ? undefined : headingTextId}
                    className="ms-2 grid grid-cols-1 gap-0.5 border-s border-border ps-1"
                  >
                    {group.items.map(renderItem)}
                  </ol>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* The Add New Page action stays at the bottom of the Outline tab. */}
      <div className="sticky bottom-0 border-t border-border bg-page/95 p-3 backdrop-blur-sm">
        <button
          type="button"
          aria-label={messages.editorShell.addPageLabel}
          onClick={onAddPage}
          className={`flex w-full items-center justify-center gap-1.5 rounded-full border border-dashed border-input px-3 py-2 text-xs font-semibold text-ink-muted transition-all hover:border-primary hover:bg-tint-hover hover:text-primary ${FOCUS}`}
        >
          <FilePlus2 aria-hidden className="size-3.5" />
          {messages.editorShell.addPage}
        </button>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
