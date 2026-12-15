import { Head, Html, Main, NextScript } from "next/document";
import Script from "next/script";

// Sets the page language (WCAG 3.1.1, found by axe-core). "en" matches the message catalogue
// (R-23). When the i18n library is chosen, this is where the locale will be set.
export default function Document() {
  return (
    <Html lang="en" suppressHydrationWarning>
      <Head>
        {/* IBM Plex Sans is the interface font (owner choice 2026-12-14; it was Urbanist). IBM Plex Serif
            sets the landing headline's accent words (2026-12-15). Open Sans stays
            for report content and exports, Roboto Mono for code (design.md section 3). All SIL OFL,
            loaded from Google Fonts for now; the owner decides whether to self-host. */}
        <link rel="icon" type="image/png" href="/brand/world-bank-globe.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Serif:ital,wght@0,600;1,500&family=Open+Sans:ital,wght@0,300;0,400;0,600;0,700;0,800;1,400&family=Roboto+Mono:wght@400;500&display=swap"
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
