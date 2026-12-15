import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

import { NavLinks } from "./NavLinks";

// The app's left sidebar from 1024px up (owner request 2026-12-14: the sidebar layout of the
// Workdela screenshot, in the app's own blues). The logo and name on top, then the sections. Below
// 1024px the same sections open from the Menu button in the top bar.
export function AppSidebar() {
  const { pathname } = useRouter();
  return (
    <aside
      aria-label={messages.shell.sidebarLabel}
      className="hidden w-(--side-width) shrink-0 flex-col border-e border-sky-line bg-sidebar lg:flex"
    >
      <Link
        href={ROUTES.home}
        className="flex h-(--bar-height) shrink-0 items-center gap-3 border-b border-sky-line px-4 text-ink-heading outline-none hover:text-ink-heading focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-sky-line bg-surface">
          <Image src="/brand/entity-bank-troop-logo.svg" unoptimized alt={messages.shell.logoAlt} width={30} height={30} priority />
        </span>
        <span className="text-sm leading-4 font-bold">{messages.app.name}</span>
      </Link>
      <nav aria-label={messages.shell.mainNavLabel} className="min-h-0 flex-1 overflow-y-auto p-3">
        <NavLinks currentPath={pathname} rail={false} />
      </nav>
    </aside>
  );
}
