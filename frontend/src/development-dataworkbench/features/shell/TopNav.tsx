import Link from "next/link";
import { useRouter } from "next/router";
import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useIsSignedIn } from "@/development-dataworkbench/state/session-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

import { navItems } from "./shell-nav";

// The app's links in the top bar (owner request 2026-12-15; they replace the sidebar and its Menu
// button). Below 1024px each link is its icon, with the name as its accessible name and tooltip. The
// current page has a fill, a heavier name and aria-current, not colour alone (R-20).
export function TopNav() {
  const { pathname } = useRouter();
  const signedIn = useIsSignedIn();
  if (!signedIn) return null;
  const onChat = pathname === ROUTES.chat;
  return (
    <nav aria-label={messages.shell.mainNavLabel}>
      <ul className="flex items-center gap-1">
        {navItems.map(({ id, href, label: name, icon: Icon }) => {
          // On the chat, the way on is the canvas, with this conversation beside it (owner request 2026-12-29).
          const toCanvas = id === "workspace" && onChat;
          const label = toCanvas ? messages.shell.navCanvas : name;
          const current = pathname === href && !toCanvas;
          return (
            <li key={id}>
              <Link
                href={toCanvas ? { pathname: ROUTES.workspace, query: { chat: "open" } } : href}
                onClick={toCanvas ? () => useViewStore.setState({ depthMenuCollapsed: false }) : undefined}
                aria-current={current ? "page" : undefined}
                title={label}
                className={cn(
                  "flex h-10 min-w-10 items-center justify-center gap-2 rounded-button px-2.5 text-sm font-medium whitespace-nowrap text-ink outline-none hover:bg-tint lg:px-3.5",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  current && "bg-tint font-semibold text-ink-heading",
                )}
              >
                <Icon aria-hidden className={cn("size-[18px] shrink-0", current ? "text-primary" : "text-ink-muted")} />
                <span className="sr-only lg:not-sr-only">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
