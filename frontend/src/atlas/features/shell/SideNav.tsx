"use client";

import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { useRouter } from "next/router";
import { useSyncExternalStore } from "react";

import { messages } from "@/atlas/platform/messages";
import { cn } from "@/lib/utils";

import { NavLinks } from "./NavLinks";

const STORAGE_KEY = "atlas.sidebar";

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function readOpen() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "open";
  } catch {
    return false;
  }
}

// Sidebar: a 64px rail at rest from 1024px, 224px when the person expands it. The choice is a view
// preference kept in local storage (R-30: never sent to the server). It changes at once, with no
// animation (design.md). Below 1024px the menu sheet in the bar replaces it.
export function SideNav() {
  const { pathname } = useRouter();
  const open = useSyncExternalStore(subscribe, readOpen, () => false);

  function toggle() {
    try {
      window.localStorage.setItem(STORAGE_KEY, open ? "rail" : "open");
    } catch {
      // Ignore: the choice just is not remembered.
    }
    listeners.forEach((l) => l());
  }

  const Icon = open ? ChevronsLeft : ChevronsRight;
  const label = open ? messages.shell.collapseSidebar : messages.shell.expandSidebar;

  return (
    <nav
      id="main-nav"
      aria-label={messages.shell.mainNavLabel}
      className={cn(
        "hidden shrink-0 flex-col gap-1 overflow-visible border-e border-line bg-page p-2 lg:flex",
        open ? "w-(--side-width) px-3" : "w-(--rail-width)"
      )}
    >
      <NavLinks currentPath={pathname} rail={!open} />
      <div className="mt-auto">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={toggle}
          className={cn(
            "group/nav relative flex min-h-11 w-full items-center gap-3 rounded-sm px-3 text-sm text-ink outline-none hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
            !open && "justify-center px-0"
          )}
        >
          <Icon aria-hidden className="size-4 text-ink-muted" />
          <span
            className={cn(
              !open &&
                "sr-only group-hover/nav:not-sr-only group-hover/nav:absolute group-hover/nav:start-[calc(100%+0.5rem)] group-hover/nav:bottom-1 group-hover/nav:z-30 group-hover/nav:rounded-sm group-hover/nav:border group-hover/nav:border-line group-hover/nav:bg-surface group-hover/nav:px-3 group-hover/nav:py-1 group-hover/nav:whitespace-nowrap group-focus-visible/nav:not-sr-only group-focus-visible/nav:absolute group-focus-visible/nav:start-[calc(100%+0.5rem)] group-focus-visible/nav:bottom-1 group-focus-visible/nav:z-30 group-focus-visible/nav:rounded-sm group-focus-visible/nav:border group-focus-visible/nav:border-line group-focus-visible/nav:bg-surface group-focus-visible/nav:px-3 group-focus-visible/nav:py-1 group-focus-visible/nav:whitespace-nowrap"
            )}
          >
            {label}
          </span>
        </button>
      </div>
    </nav>
  );
}
