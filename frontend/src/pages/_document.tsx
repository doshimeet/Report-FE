import { Head, Html, Main, NextScript } from "next/document";
import Script from "next/script";

// Sets the page language (WCAG 3.1.1, found by axe-core). "en" matches the message catalogue
// (R-23). When the i18n library is chosen, this is where the locale will be set.
export default function Document() {
  return (
    <Html lang="en" suppressHydrationWarning>
      <Head>
        {/* Geist sets the whole app and Geist Mono its code (owner choice 2026-12-15). Both SIL OFL,
            loaded from Google Fonts for now; the owner decides whether to self-host. */}
        <link rel="icon" type="image/png" href="/brand/world-bank-globe.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist:ital,wght@0,400..700;1,400..700&family=Geist+Mono:wght@400;500;600&display=swap"
        />
      </Head>
      <body>
        <Script src="/theme.js" strategy="beforeInteractive" />
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
