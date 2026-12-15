import { useId, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

// Visible focus (R-21). `outline-none` in the shadcn base clears the width, so the solid style is
// restated (Tailwind 4). The outline is drawn inside (negative offset) so the scrolling pane does
// not clip it.
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). A foldable section of the left pane: an h2 holding the one button that
// toggles it, and a region that is `hidden` when folded, so its controls leave the tab order.
// The state is by more than colour (R-20): `aria-expanded` and a chevron that turns.
//
// The live region sits OUTSIDE the hidden region, so a section announces even while it is folded.
// The button never unmounts, so folding and unfolding keeps focus on it.
export function PaneSection({
  title,
  summary,
  open,
  onToggle,
  announcement,
  children,
  bare = false,
}: {
  title: string;
  /** Current state shown next to the title (visible, and part of the button's name). */
  summary?: string;
  open: boolean;
  onToggle: () => void;
  /** Text for the polite live region. One new text per action (R-19). */
  announcement?: string;
  children: ReactNode;
  /** No heading, border or folding: the content alone, for a place that names it already (the
   *  left sidebar's Templates and Layouts views). */
  bare?: boolean;
}) {
  const baseId = useId();
  if (bare)
    return (
      <div className="flex min-w-0 flex-col gap-3 px-1">
        {children}
        {announcement !== undefined ? (
          <div role="status" aria-live="polite" className="sr-only">
            {announcement}
          </div>
        ) : null}
      </div>
    );
  const buttonId = `${baseId}-button`;
  const regionId = `${baseId}-region`;

  return (
    <div className="shrink-0 border-t border-border">
      <h2 className="m-0 text-[13px] font-semibold">
        <button
          type="button"
          id={buttonId}
          aria-expanded={open}
          aria-controls={regionId}
          onClick={onToggle}
          // The heading style is on the button itself: the base styles reset `text-transform` on buttons.
          className={`flex min-h-10 w-full items-center gap-2 px-4 py-2 text-start text-[11px] font-bold tracking-[0.12em] text-primary uppercase hover:bg-accent ${FOCUS}`}
        >
          <ChevronDown
            aria-hidden="true"
            className={`size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${
              open ? "" : "-rotate-90 rtl:rotate-90"
            }`}
          />
          <span className="min-w-0 flex-1">
            {title}
            {summary ? (
              <span className="text-xs font-normal tracking-normal text-muted-foreground normal-case">
                {": "}
                {summary}
              </span>
            ) : null}
          </span>
        </button>
      </h2>
      <div id={regionId} hidden={!open}>
        <div className="flex min-w-0 flex-col gap-3 px-4 pb-4">{children}</div>
      </div>
      {announcement !== undefined ? (
        <div role="status" aria-live="polite" className="sr-only">
          {announcement}
        </div>
      ) : null}
    </div>
  );
}
