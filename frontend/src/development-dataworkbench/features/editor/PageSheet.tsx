import { Trash2 } from "lucide-react";

import {
  PAGE_HEADER_HEIGHT,
  PAGE_PADDING,
  type PageFrame,
} from "@/development-dataworkbench/domain/layout";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

// The inside of one report page frame: a header with the page pill (it selects the whole page), the
// widget count and "n of m" (restyled after the bento reference, owner request 2026-12-09), an empty-state line when no widget landed on the page, and the Delete page button at
// the bottom. Presentational (R-27). The frame itself is decorative and aria-hidden, drawn by the
// canvas, so the controls here are pointer shortcuts only (tabIndex -1, axe: no focusable control
// inside aria-hidden). The outline panel (R-17) is the accessible path to select and delete a page.
// pointer-events-auto: the page node itself ignores the pointer. nodrag: no canvas drag from them.
export function PageSheet({
  page,
  pageCount,
  title,
  sections = false,
  selected = false,
  emptyText = messages.layout.emptyPage,
  canDelete = false,
  onSelect,
  onDelete,
}: {
  page: PageFrame;
  pageCount: number;
  /** What the page of a report is about. */
  title?: string;
  /** The page holds sections of the report, not widgets. */
  sections?: boolean;
  /** The whole page is selected. */
  selected?: boolean;
  /** Shown when no widget landed on the page. Empty: nothing is shown. */
  emptyText?: string;
  /** Show the Delete page button: a page with widgets, or the last (blank) page. */
  canDelete?: boolean;
  /** Select this page (or clear the selection when it is already selected). */
  onSelect?: (page: PageFrame) => void;
  /** Delete every widget on this page, or remove a blank page (undoable, R-10). */
  onDelete?: (page: PageFrame) => void;
}) {
  const number = page.index + 1;
  const blank = page.widgetIds.length === 0;
  return (
    <>
      <div
        style={{
          insetBlockStart: PAGE_PADDING,
          insetInline: PAGE_PADDING,
          blockSize: PAGE_HEADER_HEIGHT,
        }}
        className="absolute flex items-center justify-between gap-3"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {onSelect ? (
            <button
              type="button"
              tabIndex={-1}
              aria-pressed={selected}
              aria-label={messages.canvas.selectPage(number)}
              onClick={(event) => {
                // The frame around it selects the page on a click too: one toggle, not two.
                event.stopPropagation();
                onSelect(page);
              }}
              className={cn(
                "nodrag pointer-events-auto rounded-full px-3.5 py-1 text-sm font-bold shadow-[0_1px_3px_color-mix(in_srgb,var(--navy)_12%,transparent)] transition-colors",
                selected
                  ? "bg-chosen text-white"
                  : "bg-card text-ink-heading hover:bg-tint",
              )}
            >
              {messages.layout.pageTitle(number)}
            </button>
          ) : (
            <span className="rounded-full bg-card px-3.5 py-1 text-sm font-bold text-ink-heading">
              {messages.layout.pageTitle(number)}
            </span>
          )}
          {title ? (
            <span title={title} className="min-w-0 truncate text-base font-bold text-ink-heading">
              {title}
            </span>
          ) : null}
          <span className="shrink-0 text-sm font-medium text-ink-muted">
            {sections ? messages.reportSections.count(page.widgetIds.length) : messages.editorShell.pageCount(page.widgetIds.length)}
          </span>
        </div>
        <span className="shrink-0 text-sm font-medium text-ink-muted tabular-nums">
          {messages.layout.pageOf(number, pageCount)}
        </span>
      </div>
      {blank && emptyText ? (
        <p
          style={{
            insetBlockStart: PAGE_PADDING + PAGE_HEADER_HEIGHT,
            insetBlockEnd: PAGE_PADDING,
            insetInline: PAGE_PADDING,
          }}
          className="absolute flex items-center justify-center text-center text-base text-muted-foreground"
        >
          {emptyText}
        </p>
      ) : null}
      {/* The footer, in the padding below the widget area: a hairline, then the Delete page button
          at the end, quiet until hovered (its label and icon say what it does, R-20). The widget
          count moved up beside the page pill. */}
      <span
        aria-hidden
        style={{ insetBlockEnd: PAGE_PADDING - 2, insetInline: PAGE_PADDING }}
        className="absolute h-px bg-[color-mix(in_srgb,var(--navy)_10%,transparent)]"
      />
      {onDelete && canDelete ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          tabIndex={-1}
          aria-label={
            blank
              ? messages.canvas.deleteBlankPage(number)
              : messages.layout.deletePage(number, messages.layout.widgets(page.widgetIds.length))
          }
          onClick={() => onDelete(page)}
          style={{ insetBlockEnd: 1, insetInlineEnd: PAGE_PADDING - 8 }}
          className="nodrag pointer-events-auto absolute h-7 rounded-full text-ink-muted hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 aria-hidden />
          {messages.canvas.deletePageButton}
        </Button>
      ) : null}
    </>
  );
}
