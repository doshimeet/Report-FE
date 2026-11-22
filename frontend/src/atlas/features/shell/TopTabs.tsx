import Link from "next/link";

import { cn } from "@/lib/utils";

import { useIsSignedIn } from "@/atlas/state/session-store";
import { messages } from "@/atlas/platform/messages";

import { navItems } from "./shell-nav";

// The main sections as tabs in the top bar (Home, Report editor, Reports), so the side rail is not
// needed and the editor keeps its width. From 1024px up; below it the Menu sheet in the bar shows the
// same items. The current tab is underlined and marked with aria-current, so it is not colour alone
// (R-20). Sections that need sign-in show only once the person is signed in.
export function TopTabs({ currentPath }: { currentPath: string }) {
  const signedIn = useIsSignedIn();
  const items = navItems.filter((item) => signedIn || !item.requiresSignIn);
  return (
    <nav aria-label={messages.shell.mainNavLabel} className="ms-2 hidden self-stretch lg:flex">
      <ul className="flex items-stretch gap-1">
        {items.map(({ id, href, label, icon: Icon }) => {
          const current = currentPath === href;
          return (
            <li key={id} className="flex">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-2 border-b-2 px-3 text-sm outline-none hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-on-dark",
                  current
                    ? "border-white font-semibold text-white"
                    : "border-transparent font-medium text-white/80"
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
