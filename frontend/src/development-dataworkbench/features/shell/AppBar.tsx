"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, type ReactNode } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

import { NavLinks } from "./NavLinks";
import { ThemeMenu } from "./ThemeMenu";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

// Top bar: white with a thin line under it, 56px (owner request 2026-12-14: the light sidebar layout;
// it was navy). With `withNav` the sidebar holds the logo and the sections from 1024px up, so the bar
// shows them only below that: the Menu button opens the sections in a sheet. Without `withNav` (the
// sign-in screen) the bar always shows the logo and name.
export function AppBar({ withNav, children }: { withNav: boolean; children?: ReactNode }) {
  const { pathname } = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <header className="sticky top-0 z-20 flex h-(--bar-height) shrink-0 items-center gap-3 border-b border-line bg-surface/95 px-4 text-ink backdrop-blur lg:px-6">
      {withNav ? (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-ink-heading hover:bg-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus lg:hidden"
            >
              <Menu aria-hidden className="size-4" />
              {messages.shell.menu}
            </button>
          </SheetTrigger>
          <SheetContent aria-describedby={undefined}>
            <div className="mb-2 flex items-center justify-between">
              <SheetTitle>{messages.shell.menu}</SheetTitle>
              <SheetClose asChild>
                <button
                  type="button"
                  className="grid size-11 place-items-center rounded-sm hover:bg-surface-2"
                >
                  <X aria-hidden className="size-5" />
                  <span className="sr-only">{messages.shell.closeMenu}</span>
                </button>
              </SheetClose>
            </div>
            <NavLinks currentPath={pathname} rail={false} onNavigate={() => setSheetOpen(false)} />
          </SheetContent>
        </Sheet>
      ) : null}
      <Link
        href={ROUTES.home}
        className={`flex min-w-0 items-center gap-3 rounded-sm text-ink-heading outline-none hover:text-ink-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${withNav ? "lg:hidden" : ""}`}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-sky-line bg-surface">
          <Image
            src="/brand/entity-bank-troop-logo.svg"
            unoptimized
            alt={messages.shell.logoAlt}
            width={30}
            height={30}
            priority
          />
        </span>
        <span className="truncate text-sm leading-4 font-bold sm:text-base">{messages.app.name}</span>
      </Link>
      <div className="ms-auto flex items-center gap-2">
        <ThemeMenu />
        {children}
      </div>
    </header>
  );
}
