import { useRouter } from "next/router";
import { useEffect, useState } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";

// A thin bar along the top while the next page loads (owner request 2026-12-11), so a click that
// changes page is answered at once. It shows only when the change takes longer than a blink (150ms),
// so a quick one does not flicker. The bar slides under motion-safe and stays still otherwise; a
// polite status says the page is loading (R-19), so the state is not the motion alone (R-20).
export function RouteProgress() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const start = (url: string, { shallow }: { shallow: boolean }) => {
      if (shallow || url === router.asPath) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setLoading(true), 150);
    };
    const done = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      setLoading(false);
    };
    router.events.on("routeChangeStart", start);
    router.events.on("routeChangeComplete", done);
    router.events.on("routeChangeError", done);
    return () => {
      done();
      router.events.off("routeChangeStart", start);
      router.events.off("routeChangeComplete", done);
      router.events.off("routeChangeError", done);
    };
  }, [router]);

  return (
    <>
      {loading ? (
        <div aria-hidden className="route-progress pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden bg-primary/15">
          <div className="route-progress-bar h-full w-1/3 bg-primary" />
        </div>
      ) : null}
      <p role="status" className="sr-only">
        {loading ? messages.loading.page : ""}
      </p>
    </>
  );
}
