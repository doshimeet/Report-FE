// Pane open/closed preferences (view state, R-30: never sent to the server). Kept in local storage
// per pane, the same approach as the sidebar ("atlas.sidebar"), always inside try/catch. When the
// person has not chosen yet, the default depends on the window width (see `defaultOpen`).

import { useCallback, useSyncExternalStore } from "react";

export type PaneId = "left" | "right" | "layout";
export const PANE_IDS: readonly PaneId[] = ["left", "right", "layout"];

const KEYS: Record<PaneId, string> = {
  left: "atlas.pane.left",
  right: "atlas.pane.right",
  layout: "atlas.pane.layout",
};

// PROPOSED breakpoints (R-35): the side panes start collapsed below 1024px (the owner's rule). The
// Properties pane needs more room, so it also starts collapsed below 1280px. The layout toolbar is
// slim and starts open everywhere.
const QUERIES: Record<PaneId, string | null> = {
  left: "(min-width: 1024px)",
  right: "(min-width: 1280px)",
  layout: null,
};

const listeners = new Set<() => void>();
function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const lists = Object.values(QUERIES)
    .filter((q): q is string => q !== null)
    .map((q) => window.matchMedia(q));
  lists.forEach((list) => list.addEventListener("change", listener));
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    lists.forEach((list) => list.removeEventListener("change", listener));
    window.removeEventListener("storage", listener);
  };
}

function stored(id: PaneId): boolean | null {
  try {
    const value = window.localStorage.getItem(KEYS[id]);
    return value === "open" ? true : value === "closed" ? false : null;
  } catch {
    return null;
  }
}

function defaultOpen(id: PaneId): boolean {
  const query = QUERIES[id];
  return query === null ? true : window.matchMedia(query).matches;
}

function read(id: PaneId): boolean {
  return stored(id) ?? defaultOpen(id);
}

function write(id: PaneId, open: boolean) {
  try {
    window.localStorage.setItem(KEYS[id], open ? "open" : "closed");
  } catch {
    // Ignore: the choice just is not remembered for the next visit.
  }
  notify();
}

/** Open state of one pane and its setter. The server snapshot is "open" (the desktop default). */
export function usePane(id: PaneId): [boolean, (open: boolean) => void] {
  const open = useSyncExternalStore(
    subscribe,
    () => read(id),
    () => true
  );
  const set = useCallback((next: boolean) => write(id, next), [id]);
  return [open, set];
}

/** Sets every pane at once ("focus canvas" and "show panels"). */
export function setAllPanes(open: boolean) {
  PANE_IDS.forEach((id) => write(id, open));
}
