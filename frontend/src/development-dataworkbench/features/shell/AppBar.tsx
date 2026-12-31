import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

import { SearchButton } from "@/development-dataworkbench/features/search/SearchButton";

import { ThemeMenu } from "./ThemeMenu";
import { TopNav } from "./TopNav";

// Top bar: white with a thin line under it, 56px. The logo and name go home; with `withNav` the app's
// links are on the right (owner request 2026-12-15: no sidebar and no Menu button). Below 640px the
// name is left out where there are links, so they fit.
export function AppBar({ withNav, children }: { withNav: boolean; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 flex h-(--bar-height) shrink-0 items-center gap-3 border-b border-line bg-surface/95 px-4 text-ink backdrop-blur lg:px-6">
      <Link
        href={ROUTES.home}
        className="flex min-w-0 items-center gap-3 rounded-sm text-ink-heading outline-none hover:text-ink-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-sky-line bg-surface">
          <Image
            src="/brand/world-bank-globe.png"
            unoptimized
            alt={messages.shell.logoAlt}
            width={30}
            height={30}
            priority
          />
        </span>
        <span className={`truncate text-sm leading-4 font-bold sm:text-base ${withNav ? "max-sm:sr-only" : ""}`}>
          {messages.app.name}
        </span>
      </Link>
      <div className="ms-auto flex items-center gap-2">
        {withNav ? <TopNav /> : null}
        {withNav ? <SearchButton /> : null}
        <ThemeMenu />
        {children}
      </div>
    </header>
  );
}
