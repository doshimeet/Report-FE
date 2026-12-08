import { Trash2 } from "lucide-react";

import {
  PAGE_HEADER_HEIGHT,
  PAGE_PADDING,
  type PageFrame,
} from "@/atlas/domain/layout";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";

// The inside of one report page frame: a header band with the page title (it selects the whole page)
// and "n of m", an empty-state line when no widget landed on the page, and the Delete page button at
// the bottom. Presentational (R-27). The frame itself is decorative and aria-hidden, drawn by the
// canvas, so the controls here are pointer shortcuts only (tabIndex -1, axe: no focusable control
// inside aria-hidden). The outline panel (R-17) is the accessible path to select and delete a page.
// pointer-events-auto: the page node itself ignores the pointer. nodrag: no canvas drag from them.
export function PageSheet({
  page,
  pageCount,
  selected = false,
  emptyText = messages.layout.emptyPage,
  canDelete = false,
  onSelect,
  onDelete,
}: {
  page: PageFrame;
  pageCount: number;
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
        className="absolute flex items-center justify-between gap-3 border-b border-border"
      >
        {onSelect ? (
          <Button
            type="button"
            variant={selected ? "default" : "secondary"}
            size="sm"
            tabIndex={-1}
            aria-pressed={selected}
            aria-label={messages.canvas.selectPage(number)}
            onClick={(event) => {
              // The frame around it selects the page on a click too: one toggle, not two.
              event.stopPropagation();
              onSelect(page);
            }}
            className="nodrag pointer-events-auto h-6 rounded-full px-2.5 text-[11px] font-bold tracking-[0.08em] uppercase"
          >
            {messages.layout.pageTitle(number)}
          </Button>
        ) : (
          <span className="text-[11px] font-bold tracking-[0.08em] text-ink-muted uppercase">
            {messages.layout.pageTitle(number)}
          </span>
        )}
        <span className="text-[11px] font-bold tracking-[0.08em] text-ink-muted uppercase">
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
      {/* The footer, in the padding below the widget area: the widget count, and the Delete page
          button (red outline, destructive) at the end. */}
      <span
        style={{ insetBlockEnd: 8, insetInlineStart: PAGE_PADDING }}
        className="absolute text-[11px] text-muted-foreground"
      >
        {messages.editorShell.pageCount(page.widgetIds.length)}
      </span>
      {onDelete && canDelete ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          tabIndex={-1}
          aria-label={
            blank
              ? messages.canvas.deleteBlankPage(number)
              : messages.layout.deletePage(number, messages.layout.widgets(page.widgetIds.length))
          }
          onClick={() => onDelete(page)}
          style={{ insetBlockEnd: 2, insetInlineEnd: PAGE_PADDING }}
          className="nodrag pointer-events-auto absolute h-7 border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 aria-hidden />
          {messages.canvas.deletePageButton}
        </Button>
      ) : null}
    </>
  );
}
