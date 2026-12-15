import type { ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";

import { AppBar } from "./AppBar";
import { AppSidebar } from "./AppSidebar";

// The frame of the app's pages (owner request 2026-12-14): the sidebar on the left, and on the
// right the light top bar over the page. `bar` goes at the end of the top bar (the avatar and any
// page buttons). The page scrolls inside its column, so the sidebar and the bar stay put.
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
    <div className="flex h-dvh bg-background text-foreground">
      <a
        href="#main"
        className="sr-only rounded-sm bg-card px-4 py-2 font-semibold text-primary focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {messages.shell.skipToMain}
      </a>
      <AppSidebar />
      <div className={`flex min-w-0 flex-1 flex-col ${className}`}>
        <AppBar withNav>{bar}</AppBar>
        {children}
      </div>
    </div>
  );
}
