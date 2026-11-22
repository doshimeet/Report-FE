"use client";

import { LogIn, LogOut } from "lucide-react";

import { messages } from "@/atlas/platform/messages";
import { useSessionStore } from "@/atlas/state/session-store";
import { useAuthActions } from "./useAuthActions";


const m = messages.auth;

const BUTTON =
  "inline-flex min-h-11 items-center gap-2 rounded-sm border border-white/70 px-3 text-sm font-semibold text-white outline-none hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-on-dark";

// Sign-in control for the app bar. Opens the Microsoft Entra ID sign-in popup through MSAL.
// With NEXT_PUBLIC_AUTH_BYPASS=true (dev only) it signs in the mock user instead.
export function SignInButton() {
  const user = useSessionStore((state) => state.user);
  const me = useSessionStore((state) => state.me);
  const { signIn, signOut } = useAuthActions();

  const name = me?.displayName ?? user?.name ?? "";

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
      <span className="hidden text-sm sm:inline" aria-label={m.signedInAs(name)}>
        {m.hello(name)}
      </span>
      <button type="button" onClick={signOut} className={BUTTON}>
        <LogOut aria-hidden className="size-4" />
        {m.signOut}
      </button>
    </div>
  );
}
