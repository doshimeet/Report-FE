import { useSyncExternalStore } from "react";
import { Search } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { useSearchStore } from "@/development-dataworkbench/state/search-store";
import { useIsSignedIn } from "@/development-dataworkbench/state/session-store";

const m = messages.search;
const never = () => () => {};
const keysHere = () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K");

/** Opens the search. Below 1024px it is its icon alone. */
export function SearchButton() {
  const signedIn = useIsSignedIn();
  const keys = useSyncExternalStore(never, keysHere, () => "");
  const open = useSearchStore((state) => state.open);
  if (!signedIn) return null;
  return (
    <button
      type="button"
      aria-label={m.openLabel}
      title={`${m.open} (${keys})`}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-keyshortcuts="Meta+K Control+K"
      onClick={() => useSearchStore.getState().setOpen(true)}
      className="inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-2 rounded-button text-sm text-ink-muted hover:bg-tint hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid lg:border lg:border-line-strong/40 lg:bg-card lg:px-2.5 pointer-coarse:h-11 pointer-coarse:min-w-11"
    >
      <Search aria-hidden className="size-[18px] lg:size-4" />
      <span aria-hidden className="hidden lg:inline">
        {m.open}
      </span>
      <kbd aria-hidden className="hidden rounded-[4px] border border-line-strong/40 px-1 font-sans text-[11px] leading-4 lg:inline">
        {keys}
      </kbd>
    </button>
  );
}
