// Pane visibility for the editor screen (R-27: one hook reads the preference store). The three
// collapsible panes are the left pane, the Properties pane and the layout toolbar. The global
// sidebar keeps its own preference ("atlas.sidebar").

import { setAllPanes, usePane } from "@/development-dataworkbench/state/pane-prefs";

export function usePanes() {
  const [left, setLeft] = usePane("left");
  const [right, setRight] = usePane("right");
  const [layout, setLayout] = usePane("layout");
  const anyOpen = left || right || layout;
  return {
    left,
    right,
    layout,
    toggleLeft: () => setLeft(!left),
    /** Opens or closes the left pane (the chat) directly, e.g. for "Refine with AI". */
    setLeft,
    toggleRight: () => setRight(!right),
    toggleLayout: () => setLayout(!layout),
    /** True when at least one pane is open, so the extra control will collapse them all. */
    anyOpen,
    /** "Focus canvas": collapse every pane. When all are collapsed already: "Show panels". */
    focusCanvas: () => setAllPanes(!anyOpen),
    /** Changes whenever the space around the canvas changes. */
    key: `${left ? 1 : 0}${right ? 1 : 0}${layout ? 1 : 0}`,
  };
}
