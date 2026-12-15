"use client";

import { useEffect, useState, type ReactNode } from "react";
import { PublicClientApplication } from "@azure/msal-browser";
import { MsalProvider } from "@azure/msal-react";

import { API_SCOPE } from "@/development-dataworkbench/services/config";
import { setAccessTokenProvider, setUnauthorizedHandler } from "@/development-dataworkbench/services/http";
import { useSessionStore } from "@/development-dataworkbench/state/session-store";
import { buildMsalConfig, isAuthBypassed, loginRequest } from "./auth-config";
import { AccessGate } from "./AccessGate";
import { SessionBridge } from "./SessionBridge";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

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
        // The API client asks MSAL for a token on each call. With a backend scope configured it
        // sends the access token, otherwise the ID token. No token while the dev bypass is on.
        setAccessTokenProvider(async () => {
          const account = instance.getActiveAccount();
          if (isAuthBypassed || !account) return null;
          const result = await instance.acquireTokenSilent({
            scopes: API_SCOPE ? [API_SCOPE] : loginRequest.scopes,
            account,
          });
          return API_SCOPE ? result.accessToken : result.idToken;
        });
        // A 401 after a token refresh means the session is over: clear it and go home.
        setUnauthorizedHandler(() => {
          useSessionStore.setState({ user: null });
          if (window.location.pathname !== ROUTES.home)
            window.location.assign(ROUTES.home);
        });
        if (!cancelled) setMsal(instance);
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
