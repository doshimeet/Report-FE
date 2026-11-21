"use client";

import { LogIn, LogOut } from "lucide-react";
import { useMsal } from "@azure/msal-react";

import { messages } from "@/atlas/platform/messages";
import { useSessionStore } from "@/atlas/state/session-store";
import { isAuthBypassed, loginRequest } from "./auth-config";


const m = messages.auth;

const BUTTON =
  "inline-flex min-h-11 items-center gap-2 rounded-sm border border-white/70 px-3 text-sm font-semibold text-white outline-none hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-on-dark";

// Sign-in control for the app bar. Opens the Microsoft Entra ID sign-in popup through MSAL.
// With NEXT_PUBLIC_AUTH_BYPASS=true (dev only) it signs in the mock user instead.
export function SignInButton() {
  const user = useSessionStore((state) => state.user);
  const me = useSessionStore((state) => state.me);
  const mockSignIn = useSessionStore((state) => state.signIn);
  const mockSignOut = useSessionStore((state) => state.signOut);
  const { instance } = useMsal();

  const signIn = async () => {
    if (isAuthBypassed) return mockSignIn();
    try {
      const result = await instance.loginPopup(loginRequest);
      instance.setActiveAccount(result.account);
    } catch (error) {
      // Closed popup, blocked popup or Entra rejecting the (dummy) client ID.
      console.error("Sign-in failed", error);
    }
  };
  const signOut = async () => {
    if (isAuthBypassed) return mockSignOut();
    try {
      await instance.logoutPopup({ account: instance.getActiveAccount() ?? undefined });
    } catch (error) {
      console.error("Sign-out failed", error);
    }
  };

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
