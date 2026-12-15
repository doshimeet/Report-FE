import Head from "next/head";

import { LandingScreen } from "@/development-dataworkbench/features/landing/LandingScreen";
import { messages } from "@/development-dataworkbench/platform/messages";

// Pages Router entries stay thin and import from `development-dataworkbench`.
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
