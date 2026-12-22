import { useEffect, useState } from "react";

import { PageLoading } from "@/development-dataworkbench/features/shell/PageLoading";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ApiError, getImage, getVersion, type ApiVersionDetail } from "@/development-dataworkbench/services";
import { ProductViewer, type ViewerHost } from "@/product-viewer";
import { Button } from "@/components/ui/button";

const m = messages.product;
const HOST: ViewerHost = { loadImage: getImage };

type Loaded = { id: string; attempt: number } & ({ version: ApiVersionDetail } | { missing: boolean });

/** A dashboard to read. It uses the shared viewer alone, as another product would, so nothing here can edit it. */
export function ProductScreen({ id }: { id: string }) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  useEffect(() => {
    let current = true;
    getVersion(id).then(
      (version) => {
        if (current) setLoaded({ id, attempt, version });
      },
      (error: unknown) => {
        if (current) setLoaded({ id, attempt, missing: error instanceof ApiError && error.status === 404 });
      }
    );
    return () => {
      current = false;
    };
  }, [id, attempt]);

  // What was loaded for another address, or before "Try again", is not this dashboard.
  if (!loaded || loaded.id !== id || loaded.attempt !== attempt) return <PageLoading label={m.loading} />;
  if (!("version" in loaded)) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-page p-6 text-center">
        <p role="alert" className="max-w-prose text-base text-ink">
          {loaded.missing ? m.notFound : m.failed}
        </p>
        {loaded.missing ? null : (
          <Button type="button" variant="outline" onClick={() => setAttempt(attempt + 1)}>
            {m.retry}
          </Button>
        )}
      </main>
    );
  }
  const { report, number } = loaded.version;
  const empty = !report.pages.some((page) => page.widgets.some((widget) => widget.content && widget.state !== "hidden"));
  return (
    <main className="min-h-dvh bg-page p-6 lg:p-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <header>
          <h1 className="text-2xl font-bold break-words text-ink-heading">{report.title}</h1>
          <p className="mt-1 text-sm text-ink-muted">{m.version(number)}</p>
        </header>
        {empty ? <p className="text-base text-ink-muted">{m.empty}</p> : <ProductViewer report={report} host={HOST} />}
      </div>
    </main>
  );
}
