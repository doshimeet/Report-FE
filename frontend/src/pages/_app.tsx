import type { AppProps } from "next/app";
import { useRouter } from "next/router";
import { useSessionHydration } from "@/atlas/state/session-store";
import { useFinaliseHydration } from "@/atlas/state/finalise-store";
import { useDraftSession } from "@/atlas/state/draft-session";
import { useThemeHydration } from "@/atlas/state/theme-store";
import { REDIRECT_PATH } from "@/atlas/features/auth/auth-config";
import { AuthProvider } from "@/atlas/features/auth/AuthProvider";
import { RouteProgress } from "@/atlas/features/shell/RouteProgress";
import "@/styles/globals.css";

export default function App({ Component, pageProps }: AppProps) {
  useSessionHydration();
  useFinaliseHydration();
  useThemeHydration();
  useDraftSession();
  const { pathname } = useRouter();
  // The popup return page must not start a second MSAL instance, so it renders outside the provider.
  if (pathname === REDIRECT_PATH) return <Component {...pageProps} />;
  return (
    <AuthProvider>
      <RouteProgress />
      <Component {...pageProps} />
    </AuthProvider>
  );
}
