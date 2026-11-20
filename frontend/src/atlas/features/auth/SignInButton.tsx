"use client";

import { LogIn, LogOut } from "lucide-react";

import { messages } from "@/atlas/platform/messages";
import { useSessionStore } from "@/atlas/state/session-store";


const m = messages.auth;

const BUTTON =
  "inline-flex min-h-11 items-center gap-2 rounded-sm border border-white/70 px-3 text-sm font-semibold text-white outline-none hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-on-dark";

// Sign-in control for the app bar. UI only: the click sets a mock session (see session-store).
// The real flow is Microsoft Entra ID, with only allow-listed users let in, and is built with the
// backend.
export function SignInButton() {
  const user = useSessionStore((state) => state.user);
  const signIn = useSessionStore((state) => state.signIn);
  const signOut = useSessionStore((state) => state.signOut);

  if (!user) {
    return (
      <button type="button" onClick={signIn} className={BUTTON}>
        <LogIn aria-hidden className="size-4" />
        {m.signIn}
      </button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-sm sm:inline" aria-label={m.signedInAs(user.name)}>
        {user.name}
      </span>
      <button type="button" onClick={signOut} className={BUTTON}>
        <LogOut aria-hidden className="size-4" />
        {m.signOut}
      </button>
    </div>
  );
}
