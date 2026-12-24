"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AuthError, PublicClientApplication } from "@azure/msal-browser";
import { MsalProvider } from "@azure/msal-react";

import { API_SCOPE } from "@/development-dataworkbench/services/config";
import { setAccessTokenProvider } from "@/development-dataworkbench/services/http";
import { buildMsalConfig, canDetectAccount, detectRequest } from "./auth-config";
import { AccessGate } from "./AccessGate";
import { SessionBridge } from "./SessionBridge";

// Wraps the whole app in MSAL. MSAL needs `window`, so the instance is built after mount and
// children render once it is initialised and any redirect sign-in has been completed.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [msal, setMsal] = useState<PublicClientApplication | null>(null);

  useEffect(() => {
    let cancelled = false;
    const instance = new PublicClientApplication(buildMsalConfig());
    instance
      .initialize()
      .then(() => instance.handleRedirectPromise())
      .then((result) => {
        if (result?.account) instance.setActiveAccount(result.account);
        else if (!instance.getActiveAccount()) {
          const [first] = instance.getAllAccounts();
          if (first) instance.setActiveAccount(first);
        }
      })
      .catch((error) => console.error("MSAL initialisation failed", error))
      .finally(() => {
        // The API client asks for a token on each call. There is one only once the backend has a scope of its own to
        // check it against. A token that cannot be had stops no call: the app works without a sign-in for now
        // (owner request 2026-12-24).
        setAccessTokenProvider(async () => {
          const account = instance.getActiveAccount();
          if (!canDetectAccount || !API_SCOPE || !account) return null;
          return instance.acquireTokenSilent({ scopes: [API_SCOPE], account }).then(
            (result) => result.accessToken,
            () => null
          );
        });
        if (cancelled) return;
        setMsal(instance);
        // The app is on the screen already. The account of the device takes the demo user's place when it is found.
        if (canDetectAccount && !instance.getActiveAccount())
          instance.ssoSilent(detectRequest).then(
            ({ account }) => instance.setActiveAccount(account),
            // Not signed in to Microsoft here, several accounts, or a browser that does not share the sign-in.
            // Chrome also stops it on localhost and on addresses inside a private network (local network access).
            (error: unknown) => console.info("No Microsoft account was detected, so the demo user is shown.", error instanceof AuthError ? error.errorCode : error)
          );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!msal) return null;
  return (
    <MsalProvider instance={msal}>
      <SessionBridge />
      <AccessGate>{children}</AccessGate>
    </MsalProvider>
  );
}
