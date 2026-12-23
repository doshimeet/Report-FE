import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useToastStore } from "@/development-dataworkbench/state/toast-store";

/** Long enough to read it and reach its button. PROPOSED (R-35). */
const STAYS_MS = 8000;

// Mounted once, in `_app`. The pop-up is a polite status, so it is read out where the person is and takes no
// focus (R-19). It leaves by itself, but not while it is pointed at or holds the focus.
export function ToastRegion() {
  const toast = useToastStore((state) => state.toast);
  const dismiss = useToastStore((state) => state.dismiss);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!toast || held) return;
    const timer = setTimeout(dismiss, STAYS_MS);
    return () => clearTimeout(timer);
  }, [toast, held, dismiss]);
  const close = () => {
    setHeld(false);
    dismiss();
  };
  return (
    <div role="status" data-print-hide className="pointer-events-none fixed inset-x-4 top-18 z-[60] flex justify-center">
      {toast ? (
        <div
          key={toast.id}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          onKeyDown={(event) => event.key === "Escape" && close()}
          className="pointer-events-auto flex max-w-xl min-w-0 items-center gap-3 rounded-lg border border-line bg-popover py-2 ps-4 pe-2 text-sm text-ink shadow-xl motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2"
        >
          <Check aria-hidden className="size-4 shrink-0 text-success" strokeWidth={3} />
          <p className="line-clamp-2 min-w-0 flex-1 break-words">{toast.text}</p>
          {toast.action ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="shrink-0 pointer-coarse:min-h-11"
              onClick={() => {
                toast.action?.onSelect();
                close();
              }}
            >
              {toast.action.label}
            </Button>
          ) : null}
          <Button type="button" size="icon-sm" variant="ghost" aria-label={messages.shell.closeNotice} className="shrink-0 text-ink-muted pointer-coarse:size-11" onClick={close}>
            <X aria-hidden />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
