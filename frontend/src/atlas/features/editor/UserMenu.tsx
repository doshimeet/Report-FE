"use client";

import Link from "next/link";
import { FolderKanban, LogOut } from "lucide-react";

import { useAuthActions } from "@/atlas/features/auth/useAuthActions";
import { messages } from "@/atlas/platform/messages";
import { useSessionStore } from "@/atlas/state/session-store";

import { usePopover } from "./use-popover";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

// The account avatar in the header: the initials open a small menu with the name, a link to the
// reports list and Sign out. The greeting "Hello, <name>" is in the menu and is the avatar's name.
export function UserMenu() {
  const [ref, { open, toggle, setOpen }] = usePopover();
  const user = useSessionStore((state) => state.user);
  const me = useSessionStore((state) => state.me);
  const { signOut } = useAuthActions();
  const name = me?.displayName ?? user?.name ?? "";
  const email = me?.email ?? user?.email ?? "";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        data-popover-trigger
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${messages.editorShell.userMenu}: ${messages.auth.hello(name)}`}
        title={messages.auth.hello(name)}
        onClick={toggle}
        className={`grid size-8 place-items-center rounded-full border border-primary/30 bg-tint text-xs font-semibold text-ink-heading hover:ring-2 hover:ring-primary/30 ${FOCUS}`}
      >
        {initials(name)}
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute end-0 top-full z-50 mt-2 w-52 rounded-xl border border-border bg-popover py-1.5 text-sm shadow-xl"
        >
          <div className="border-b border-border px-3.5 py-2">
            <p className="font-semibold text-ink-heading">{messages.auth.hello(name)}</p>
            {email ? <p className="text-xs text-ink-muted">{email}</p> : null}
          </div>
          <Link
            href="/reports"
            role="menuitem"
            onClick={() => setOpen(false)}
            className={`flex items-center gap-2 px-3.5 py-2 text-ink hover:bg-accent ${FOCUS}`}
          >
            <FolderKanban aria-hidden className="size-4 text-ink-muted" />
            {messages.editorShell.myReports}
          </Link>
          <div className="my-1 border-t border-border" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void signOut();
            }}
            className={`flex w-full items-center gap-2 px-3.5 py-2 text-start text-error hover:bg-error-bg ${FOCUS}`}
          >
            <LogOut aria-hidden className="size-4" />
            {messages.auth.signOut}
          </button>
        </div>
      ) : null}
    </div>
  );
}
