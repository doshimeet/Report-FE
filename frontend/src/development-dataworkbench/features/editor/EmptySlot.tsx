import { messages } from "@/development-dataworkbench/platform/messages";

// The inside of one empty slot of the active page layout. Purely visual (R-27): the canvas draws the
// frame as a decorative, aria-hidden node that is not focusable, selectable or draggable, and the
// label is plain text with no role. PROPOSED look (R-35): dashed border, muted surface, and the widget card corner
// (soft-corners, 24px continuous) so an empty slot matches the card that will fill it.
export function EmptySlot() {
  return (
    <div
      aria-hidden="true"
      className="soft-corners flex size-full items-center justify-center border-2 border-dashed border-input bg-muted text-sm font-medium text-muted-foreground"
    >
      {messages.pageLayout.emptySlot}
    </div>
  );
}
