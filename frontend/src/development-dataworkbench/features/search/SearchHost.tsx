import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { useSearchStore } from "@/development-dataworkbench/state/search-store";
import { useIsSignedIn } from "@/development-dataworkbench/state/session-store";

// Apart from the page, so no page is slower for it. Read once the page has settled, so the first words typed after
// Cmd+K are not lost while it is on its way.
const load = () => import("./SearchWindow");
const SearchWindow = dynamic(load, { ssr: false });

/** Cmd+K or Ctrl+K opens the search on every page (owner request 2026-12-30). */
export function SearchHost() {
  const signedIn = useIsSignedIn();
  const open = useSearchStore((state) => state.open);
  const [used, setUsed] = useState(false);
  if (open && !used) setUsed(true);

  useEffect(() => {
    if (!signedIn) return;
    const timer = window.setTimeout(() => void load().catch(() => {}), 1000);
    return () => window.clearTimeout(timer);
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const { open, setOpen } = useSearchStore.getState();
      // Not over another window that waits for an answer.
      if (!open && document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return;
      setOpen(!open);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      useSearchStore.getState().setOpen(false);
    };
  }, [signedIn]);

  return signedIn && used ? <SearchWindow /> : null;
}
