"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";

const m = messages.chat;
/** Each sidebar keeps a width of its own: the canvas's holds a conversation, the chat page's a list. */
const KEYS = { canvas: "dw.sidebar-width", chat: "dw.chat-sidebar-width" };
const MIN = 240;
const STEP = 16;

/** The widest the sidebar may be: 640 pixels, and never more than 60% of the window. */
const widest = () => Math.max(MIN, Math.min(640, Math.round(window.innerWidth * 0.6)));
const clamp = (width: number) => Math.min(widest(), Math.max(MIN, Math.round(width)));

// The kept width as a small store, so every sidebar on the page reads the same value and the
// server render (no window) shows the default width.
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = (key: string) => {
  const kept = Number(window.localStorage.getItem(key));
  return kept ? clamp(kept) : null;
};

/**
 * The width the user dragged the sidebar to, kept in this browser (owner request 2026-12-17).
 * Null until they drag: the sidebar then keeps its own width for the view.
 */
export function useSidebarWidth(of: keyof typeof KEYS) {
  const key = KEYS[of];
  const width = useSyncExternalStore(subscribe, () => read(key), () => null);
  const change = useCallback((next: number | null) => {
    if (next === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, String(clamp(next)));
    listeners.forEach((listener) => listener());
  }, [key]);
  return [width, change] as const;
}

// The edge of the sidebar: drag it, or focus it and press the arrow keys. A double click, or Home,
// gives the sidebar its own width back.
export function SidebarResizer({
  target,
  width,
  onWidth,
}: {
  target: RefObject<HTMLElement | null>;
  width: number | null;
  onWidth: (width: number | null) => void;
}) {
  const start = useRef<{ x: number; width: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  // What is on the screen: a small window can show it narrower than the width that was kept.
  const current = () => target.current?.getBoundingClientRect().width ?? width ?? MIN;

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { x: event.clientX, width: current() };
    setDragging(true);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    onWidth(start.current.width + event.clientX - start.current.x);
  };
  const up = () => {
    start.current = null;
    setDragging(false);
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = event.shiftKey ? STEP * 4 : STEP;
    if (event.key === "ArrowLeft") onWidth(current() - by);
    else if (event.key === "ArrowRight") onWidth(current() + by);
    else if (event.key === "Home") onWidth(null);
    else return;
    event.preventDefault();
  };

  // While dragging, the whole page shows the resize cursor and no text is selected.
  useEffect(() => {
    if (!dragging) return;
    const { cursor, userSelect } = document.body.style;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    return () => {
      document.body.style.cursor = cursor;
      document.body.style.userSelect = userSelect;
    };
  }, [dragging]);

  const now = Math.round(width ?? target.current?.getBoundingClientRect().width ?? MIN);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={m.resizeSidebar}
      aria-valuenow={now}
      aria-valuemin={MIN}
      aria-valuemax={640}
      title={m.resizeSidebarHint}
      tabIndex={0}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onDoubleClick={() => onWidth(null)}
      onKeyDown={key}
      data-dragging={dragging || undefined}
      className="sidebar-resizer absolute inset-y-0 -end-1.5 z-30 w-3 cursor-col-resize touch-none outline-none"
    >
      <span aria-hidden />
    </div>
  );
}
