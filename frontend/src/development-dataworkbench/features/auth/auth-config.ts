import type { Configuration, PopupRequest } from "@azure/msal-browser";

// Both values are public identifiers (not secrets). Real ones replace the dummies in .env.local.
const DUMMY_CLIENT_ID = "00000000-0000-0000-0000-000000000000";

/**
 * Skips Entra and signs in the mock user. NEXT_PUBLIC_AUTH_BYPASS works in development only and is ignored in production builds.
 * NEXT_PUBLIC_AUTH_BYPASS_DEPLOYED=true works in a production build too: for a test deployment whose API takes one shared token
 * (the route in pages/api/v1 adds it), where nobody can sign in with Entra yet. Keep that deployment behind a login of its own
 * (for example Vercel Deployment Protection), because anyone who can load the app can use the API.
 */
export const isAuthBypassed =
  (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_AUTH_BYPASS === "true") ||
  process.env.NEXT_PUBLIC_AUTH_BYPASS_DEPLOYED === "true";

export const REDIRECT_PATH = "/redirect";

const clientId = process.env.NEXT_PUBLIC_ENTRA_CLIENT_ID ?? DUMMY_CLIENT_ID;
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
