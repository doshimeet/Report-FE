import type { ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";

import { AppBar } from "./AppBar";

// The frame of the app's pages: the light top bar with the app's links over the page, at full width
// (owner request 2026-12-15: the sidebar is gone). `bar` goes at the end of the top bar (the avatar
// and any page buttons). The page scrolls under the bar, so the bar stays put.
export function AppShell({
  bar,
  children,
  className = "",
}: {
  bar?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex h-dvh flex-col bg-background text-foreground ${className}`}>
      <a
        href="#main"
        className="sr-only rounded-sm bg-card px-4 py-2 font-semibold text-primary focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {messages.shell.skipToMain}
      </a>
      <AppBar withNav>{bar}</AppBar>
      {children}
    </div>
  );
}
