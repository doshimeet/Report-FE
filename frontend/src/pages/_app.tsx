import type { AppProps } from "next/app";
import { useRouter } from "next/router";
import { useSessionHydration } from "@/development-dataworkbench/state/session-store";
import { useFinaliseHydration } from "@/development-dataworkbench/state/finalise-store";
import { useDraftSession } from "@/development-dataworkbench/state/draft-session";
import { useThemeHydration } from "@/development-dataworkbench/state/theme-store";
import { REDIRECT_PATH } from "@/development-dataworkbench/features/auth/auth-config";
import { AuthProvider } from "@/development-dataworkbench/features/auth/AuthProvider";
import { ToastRegion } from "@/development-dataworkbench/features/shell/ToastRegion";
import { CrashGuard } from "@/development-dataworkbench/features/shell/CrashGuard";
import { SearchHost } from "@/development-dataworkbench/features/search/SearchHost";
import { RouteProgress } from "@/development-dataworkbench/features/shell/RouteProgress";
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
    <CrashGuard page>
      <AuthProvider>
        <RouteProgress />
        <CrashGuard page resetKey={pathname}>
          <Component {...pageProps} />
        </CrashGuard>
        <SearchHost />
        <ToastRegion />
      </AuthProvider>
    </CrashGuard>
  );
}
