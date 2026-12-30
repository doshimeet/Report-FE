export const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";
export const FIELD = `h-10 w-full rounded-sm border border-input bg-card px-2 text-sm ${FOCUS}`;
/** A tab of a sidebar's rail: its icon over its name. The open one is filled and bold, not told by colour alone (R-20). */
export const RAIL_BUTTON = `flex w-16 flex-col items-center gap-1 rounded-button px-1 py-2 text-[0.6875rem] leading-tight text-ink-muted hover:bg-ink/[0.06] hover:text-ink ${FOCUS}`;
export const RAIL_OPEN = "bg-tint font-bold text-ink-heading";
