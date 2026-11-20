import type { AppProps } from "next/app";
import { useSessionHydration } from "@/atlas/state/session-store";
import { useFinaliseHydration } from "@/atlas/state/finalise-store";
import "@/styles/globals.css";

export default function App({ Component, pageProps }: AppProps) {
  useSessionHydration();
  useFinaliseHydration();
  return <Component {...pageProps} />;
}
