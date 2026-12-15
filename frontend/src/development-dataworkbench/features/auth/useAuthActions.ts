"use client";

import { useMsal } from "@azure/msal-react";

import { useSessionStore } from "@/development-dataworkbench/state/session-store";
import { isAuthBypassed, loginRequest } from "./auth-config";

// Sign in and sign out, shared by the sign-in button and the user menu. Opens the Microsoft Entra ID
// popup through MSAL. With NEXT_PUBLIC_AUTH_BYPASS=true (dev only) it uses the mock user instead.
export function useAuthActions() {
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
  return { signIn, signOut };
}
