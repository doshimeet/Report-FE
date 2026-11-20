import Link from "next/link";

import { cn } from "@/lib/utils";

import { useIsSignedIn } from "@/atlas/state/session-store";

import { navItems } from "./shell-nav";

// Shared by the sidebar and the menu sheet. `rail` hides the label from sight (it stays in the link as
// the accessible name) and shows it in a tooltip on hover and keyboard focus, as design.md describes.
export function NavLinks({
  currentPath,
  rail,
  onNavigate,
}: {
  currentPath: string;
  rail: boolean;
  onNavigate?: () => void;
}) {
  const signedIn = useIsSignedIn();
  const items = navItems.filter((item) => signedIn || !item.requiresSignIn);
  return (
    <ul className="flex flex-col gap-1">
      {items.map(({ id, href, label, icon: Icon }) => {
        const current = currentPath === href;
        return (
          <li key={id}>
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "group/nav relative flex min-h-11 items-center gap-3 rounded-sm px-3 text-sm text-ink outline-none hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                rail && "justify-center px-0",
                current &&
                  "bg-tint font-semibold text-ink-heading shadow-[inset_3px_0_0_var(--primary)] hover:bg-tint"
              )}
            >
              <Icon aria-hidden className={cn("size-4", current ? "text-primary" : "text-ink-muted")} />
              <span
                className={cn(
                  rail &&
                    "sr-only group-hover/nav:not-sr-only group-hover/nav:absolute group-hover/nav:start-[calc(100%+0.5rem)] group-hover/nav:top-1/2 group-hover/nav:z-30 group-hover/nav:-translate-y-1/2 group-hover/nav:rounded-sm group-hover/nav:border group-hover/nav:border-line group-hover/nav:bg-surface group-hover/nav:px-3 group-hover/nav:py-1 group-hover/nav:whitespace-nowrap group-focus-visible/nav:not-sr-only group-focus-visible/nav:absolute group-focus-visible/nav:start-[calc(100%+0.5rem)] group-focus-visible/nav:top-1/2 group-focus-visible/nav:z-30 group-focus-visible/nav:-translate-y-1/2 group-focus-visible/nav:rounded-sm group-focus-visible/nav:border group-focus-visible/nav:border-line group-focus-visible/nav:bg-surface group-focus-visible/nav:px-3 group-focus-visible/nav:py-1 group-focus-visible/nav:whitespace-nowrap"
                )}
              >
                {label}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
