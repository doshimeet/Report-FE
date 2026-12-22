import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { ProductScreen } from "@/development-dataworkbench/features/product/ProductScreen";
import { PageLoading } from "@/development-dataworkbench/features/shell/PageLoading";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useIsSignedIn, useSessionResolved } from "@/development-dataworkbench/state/session-store";

// A dashboard to read, by the id of a saved version. The same UI-only guard as the other pages.
export default function ProductPage() {
  const router = useRouter();
  const resolved = useSessionResolved();
  const signedIn = useIsSignedIn();
  useEffect(() => {
    if (resolved && !signedIn) void router.replace(ROUTES.home);
  }, [resolved, signedIn, router]);
  const { id } = router.query;

  return (
    <>
      <Head>
        <title>{messages.product.pageTitle}</title>
      </Head>
      {signedIn && typeof id === "string" ? <ProductScreen id={id} /> : <PageLoading />}
    </>
  );
}
