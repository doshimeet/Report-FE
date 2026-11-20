import Head from "next/head";

import { LandingScreen } from "@/atlas/features/landing/LandingScreen";
import { messages } from "@/atlas/platform/messages";

// Pages Router entries stay thin and import from `atlas`.
export default function Home() {
  return (
    <>
      <Head>
        <title>{messages.landing.pageTitle}</title>
      </Head>
      <LandingScreen />
    </>
  );
}
