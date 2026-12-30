"use client";

import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { cn } from "cn";

import { usePopover } from "@/development-dataworkbench/features/editor/use-popover";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useSessionStore } from "@/development-dataworkbench/state/session-store";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

// The account avatar shown in every app bar. There is no Sign in or Sign out: the person is the demo
// user until the Microsoft account of the device is detected in the background (AuthProvider). The
// initials open a small menu with the name, the email, which of the two it is, and a link to the reports.
// `onDark` is for the navy app bar.
export function UserAvatar({ onDark = false }: { onDark?: boolean }) {
  const [ref, { open, toggle, setOpen }] = usePopover();
  const user = useSessionStore((state) => state.user);
  const account = useSessionStore((state) => state.account);
  const { name, email } = account ?? user ?? { name: "", email: "" };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        data-popover-trigger
        aria-haspopup="menu"
        aria-expanded={open}
        // The initials shown are part of the name, so saying what is on the screen finds it (WCAG 2.5.3).
        aria-label={`${initials(name)}, ${messages.editorShell.userMenu}: ${messages.auth.hello(name)}`}
        title={messages.auth.hello(name)}
        onClick={toggle}
        className={cn(
          "grid size-9 place-items-center rounded-button text-xs font-semibold",
          onDark
            ? "border border-white/60 bg-white text-navy hover:ring-2 hover:ring-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-on-dark"
            : `border border-primary/30 bg-tint text-ink-heading hover:ring-2 hover:ring-primary/30 ${FOCUS}`
        )}
      >
        {initials(name)}
      </button>
      {open ? (
        <div
          role="menu"
          className="chrome-reset absolute end-0 top-full z-50 mt-2 w-56 rounded-xl border border-border bg-popover py-1.5 text-sm text-ink shadow-xl"
        >
          <div className="border-b border-border px-3.5 py-2">
            <p className="font-semibold break-words text-ink-heading">{name}</p>
            {email && email !== name ? <p className="text-xs break-words text-ink-muted">{email}</p> : null}
            <p className="mt-1 text-xs text-ink-muted">{account ? messages.auth.microsoft : messages.auth.demo}</p>
          </div>
          <Link
            href={ROUTES.reports}
            role="menuitem"
            onClick={() => setOpen(false)}
            className={`flex items-center gap-2 px-3.5 py-2 text-ink hover:bg-accent hover:text-ink ${FOCUS}`}
          >
            <FolderKanban aria-hidden className="size-4 text-ink-muted" />
            {messages.editorShell.myReports}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
