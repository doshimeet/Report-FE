import type { Configuration, PopupRequest, SsoSilentRequest } from "@azure/msal-browser";

// Both values are public identifiers (not secrets). Real ones replace the dummies in .env.local.
const DUMMY_CLIENT_ID = "00000000-0000-0000-0000-000000000000";

/** Dev-only switch: skips Entra and signs in the mock user. Ignored in production builds. */
export const isAuthBypassed =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_AUTH_BYPASS === "true";

export const REDIRECT_PATH = "/redirect";

const clientId = process.env.NEXT_PUBLIC_ENTRA_CLIENT_ID ?? DUMMY_CLIENT_ID;
/** False until the client ID of a real app registration is set. Microsoft answers nobody else, so it is not asked. */
export const canDetectAccount = !isAuthBypassed && clientId !== "" && clientId !== DUMMY_CLIENT_ID;
const authority =
  process.env.NEXT_PUBLIC_ENTRA_AUTHORITY ?? "https://login.microsoftonline.com/common";

export function buildMsalConfig(): Configuration {
  return {
    auth: {
      clientId,
      authority,
      // Popup sign-in returns to this page, which hands the result back to the main window.
      // It must be registered as a SPA redirect URI in Entra.
      redirectUri: `${window.location.origin}${REDIRECT_PATH}`,
      postLogoutRedirectUri: window.location.origin,
    },
    cache: { cacheLocation: "sessionStorage" },
  };
}

export const loginRequest: PopupRequest = { scopes: ["openid", "profile", "email"] };
/** Asks Microsoft, out of sight, who is signed in to this browser. It never opens a window or leaves the page. */
export const detectRequest: SsoSilentRequest = { scopes: ["openid", "profile", "email"] };
