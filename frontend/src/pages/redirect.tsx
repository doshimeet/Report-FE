import { useEffect } from "react";
import { broadcastResponseToMainFrame } from "@azure/msal-browser/redirect-bridge";

// Return page for the Entra sign-in popup. It passes the result to the main window, which closes
// the popup. Register this page's URL (<origin>/redirect) as a SPA redirect URI in Entra.
export default function RedirectPage() {
  useEffect(() => {
    broadcastResponseToMainFrame().catch((error) => console.error("Sign-in response failed", error));
  }, []);
  return null;
}
