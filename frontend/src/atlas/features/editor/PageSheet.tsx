import { X } from "lucide-react";

import {
  PAGE_HEADER_HEIGHT,
  PAGE_PADDING,
  type PageFrame,
} from "@/atlas/domain/layout";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";

// The inside of one report page frame: a header band with the page title and "n of m", and an
// empty-state line when no widget landed on the page. Presentational (R-27). The frame itself is
// decorative and aria-hidden, drawn by the canvas; the outline panel (R-17) is the accessible path.
export function PageSheet({
  page,
  pageCount,
  emptyText = messages.layout.emptyPage,
  onDelete,
}: {
  page: PageFrame;
  pageCount: number;
  /** Shown when no widget landed on the page. Empty: nothing is shown. */
  emptyText?: string;
  /** The cross: delete every widget on this page (undoable, R-10). Shown only on a page that has
   *  widgets. */
  onDelete?: (page: PageFrame) => void;
}) {
  const number = page.index + 1;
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
        <span className="text-base font-semibold text-foreground">
          {messages.layout.pageTitle(number)}
        </span>
        <span className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {messages.layout.pageOf(number, pageCount)}
          </span>
          {onDelete && page.widgetIds.length > 0 ? (
            // The frame is decorative and aria-hidden, so this cross is a pointer shortcut only:
            // tabIndex -1 keeps it out of the tab order (axe: no focusable control inside aria-hidden).
            // The accessible path is the trash on the page heading in the outline (R-17).
            // pointer-events-auto: the page node itself ignores the pointer. nodrag: no canvas drag.
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              tabIndex={-1}
              aria-label={messages.layout.deletePage(
                number,
                messages.layout.widgets(page.widgetIds.length)
              )}
              onClick={() => onDelete(page)}
              className="nodrag pointer-events-auto size-7"
            >
              <X aria-hidden />
            </Button>
          ) : null}
        </span>
      </div>
      {page.widgetIds.length === 0 && emptyText ? (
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
    </>
  );
}
