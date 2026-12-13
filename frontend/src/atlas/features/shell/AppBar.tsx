"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, type ReactNode } from "react";

import { messages } from "@/atlas/platform/messages";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

import { NavLinks } from "./NavLinks";
import { ThemeMenu } from "./ThemeMenu";
import { TopTabs } from "./TopTabs";
import { ROUTES } from "@/atlas/platform/routes";

// Top bar: navy (--navy, the theme's navy; design refresh 2026-12-11), 56px, the logo and the wordmark (design.md section 5). `withNav` adds the Menu
// button below 1024px, which opens the sidebar's items in a modal sheet.
// STOPGAP (flag for the owner): the logo file is the existing public/brand PNG. It is altered
// (white background made transparent) and its lettering is dark navy, so it would vanish on the
// navy bar. It sits on a white 44px tile, which design.md does not call for. design.md wants the
// unaltered white official file on navy.
export function AppBar({ withNav, children }: { withNav: boolean; children?: ReactNode }) {
  const { pathname } = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <header
      data-on-dark
      className="sticky top-0 z-20 flex h-(--bar-height) shrink-0 items-center gap-4 bg-navy px-4 text-white lg:px-6"
    >
      {withNav ? (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              className="inline-flex h-10 items-center gap-2 rounded-sm border border-transparent px-3 text-sm font-semibold hover:border-white aria-expanded:border-white lg:hidden"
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
        className="flex items-center gap-3 rounded-sm text-white outline-none hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-on-dark"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-sm bg-surface">
          <Image
            src="/brand/entity-bank-troop-logo.svg"
            unoptimized
            alt={messages.shell.logoAlt}
            width={40}
            height={40}
            priority
          />
        </span>
        <span className="text-lg leading-6 font-bold">{messages.app.name}</span>
      </Link>
      {withNav ? <TopTabs currentPath={pathname} /> : null}
      <div className="ms-auto flex items-center gap-2">
        <ThemeMenu />
        {children}
      </div>
    </header>
  );
}
