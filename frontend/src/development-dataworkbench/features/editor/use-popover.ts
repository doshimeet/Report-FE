import { useEffect, useRef, useState } from "react";

// Open and close state for a small popover: closes on Escape (focus returns to its trigger) and on
// a press outside it (R-21). The returned ref goes on the wrapper that holds both the trigger and
// the panel.
export function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      ref.current?.querySelector<HTMLElement>("[data-popover-trigger]")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // The ref is returned apart from the state, so reading `open` in render is plain state use.
  return [ref, { open, setOpen, toggle: () => setOpen((value) => !value) }] as const;
}
