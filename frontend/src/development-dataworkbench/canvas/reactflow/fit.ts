import type { FitViewOptions } from "@xyflow/react";

// The margin "fit to view" leaves around the widgets, shared by the canvas and its zoom controls.
// Per side (owner request 2026-12-11): the top keeps clear of the format bar shown for a selected
// widget, and the bottom of the action dock, so neither covers a widget after a fit. PROPOSED (R-35).
export const FIT_PADDING: FitViewOptions["padding"] = {
  top: "72px",
  bottom: "92px",
  left: "6%",
  right: "6%",
};
