import { useEffect, useState } from "react";
import { LoaderCircle, Plus, Sparkles } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import { addSuggested, readSuggestions, suggest, useLive } from "./backend";

const m = messages.live.suggest;

// Widgets the AI model suggests adding to the report on the canvas, under the saved ones in the Widgets
// panel. The model picks from what the source has and gives a reason; the author decides (R-12).
export function SuggestedWidgets({ locked }: { locked: boolean }) {
  const reportId = useLive((state) => (state.report?.status === "draft" ? state.report.id : null));
  const items = useLive((state) => state.suggested);
  const state = useLive((live) => live.suggesting);
  const [adding, setAdding] = useState<string | null>(null);
  // What was suggested before is shown again. It costs nothing: only the button asks the model.
  useEffect(() => {
    if (reportId) void readSuggestions();
  }, [reportId]);
  const running = state === "running";
  const shown = items ?? [];

  return (
    <section aria-labelledby="suggested-widgets" className="border-t border-line p-3">
      <h2 id="suggested-widgets" className="mb-2 px-1 text-[11px] font-bold tracking-[0.12em] text-primary uppercase">
        {m.title}
      </h2>
      <p className="mb-2 px-1 text-xs text-ink-muted">{reportId ? m.hint : m.draftOnly}</p>
      {reportId ? (
        <>
          <ul aria-label={m.title} className="flex flex-col gap-2">
            {shown.map((item) => {
              const key = `${item.type}.${item.indicator.id}`;
              const type = m.types[item.type];
              const off = locked || adding !== null;
              return (
                <li key={key} className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-card p-3">
                  <span className="text-xs text-ink-muted">{type}</span>
                  <span className="text-xs font-semibold break-words text-ink">{item.name}</span>
                  <span className="text-xs break-words text-ink-muted">{item.reason}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={m.addLabel(type, item.name)}
                    aria-disabled={off}
                    onClick={() => {
                      if (off) return;
                      setAdding(key);
                      void addSuggested(item).finally(() => setAdding(null));
                    }}
                    className={off ? "cursor-not-allowed opacity-50" : ""}
                  >
                    {adding === key ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Plus aria-hidden />}
                    {m.add}
                  </Button>
                </li>
              );
            })}
          </ul>
          <p role="status" className="px-1 text-xs text-ink-muted">
            {running ? m.working : state === "done" && shown.length === 0 ? m.none : ""}
          </p>
          <Button
            type="button"
            variant="outline"
            aria-disabled={running}
            onClick={() => void suggest()}
            className={`mt-3 w-full ${running ? "cursor-not-allowed opacity-50" : ""}`}
          >
            {running ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Sparkles aria-hidden />}
            {shown.length > 0 || state === "done" ? m.again : m.ask}
          </Button>
        </>
      ) : null}
    </section>
  );
}
