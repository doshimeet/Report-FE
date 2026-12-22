import { useId, useState } from "react";
import { ArrowUp, LoaderCircle } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const c = messages.guidedFlow.change;

/** What a change did, or what to type instead. */
export interface ChangeResult {
  changed: boolean;
  text: string;
}

// The request box of the Widgets step (owner request 2026-12-22): the request as it stands, and a place
// to change it in words. The API reads the words, with the AI model when there is one, and the widgets,
// the economies, the period and the indicators change with it. Each change can be taken back.
export function WidgetRequest({
  request,
  scope,
  onChange,
  onUndo,
}: {
  request: string;
  /** The economies, the period and the indicators, in one line. */
  scope: string;
  onChange: (text: string) => Promise<ChangeResult>;
  onUndo: () => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<ChangeResult | null>(null);
  const submit = async () => {
    if (working || !text.trim()) return;
    setWorking(true);
    setResult(null);
    const made = await onChange(text.trim());
    setWorking(false);
    setResult(made);
    // Words that changed nothing stay, to be put another way.
    if (made.changed) setText("");
  };
  return (
    <section aria-labelledby={`${id}-heading`} className="min-w-0">
      <h2 id={`${id}-heading`} className="text-base font-semibold text-ink-heading">
        {c.heading}
      </h2>
      <p className="mt-1 text-sm break-words text-ink">{request}</p>
      <p className="mt-0.5 text-sm break-words text-ink-muted">{scope}</p>
      {/* Not a form: the step is one already. */}
      <div className="mt-3 flex items-end gap-2 rounded-[var(--widget-radius)] border border-line-strong/60 bg-card p-2 focus-within:border-chosen">
        <Textarea
          aria-label={c.label}
          aria-describedby={`${id}-result`}
          value={text}
          rows={2}
          maxLength={1000}
          placeholder={c.placeholder}
          className="min-h-14 flex-1 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            void submit();
          }}
        />
        <Button type="button" onClick={() => void submit()} size="icon-lg" aria-label={c.send} title={c.send} className="rounded-full" disabled={working || !text.trim()}>
          {working ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <ArrowUp aria-hidden />}
        </Button>
      </div>
      <div id={`${id}-result`} role="status" className="mt-2 flex min-h-5 flex-wrap items-center gap-x-2 text-sm text-ink-muted">
        {working ? c.working : result ? <span className="min-w-0 break-words">{result.text}</span> : null}
        {result?.changed ? (
          <button
            type="button"
            className="cursor-pointer font-semibold text-chosen underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
            onClick={() => {
              onUndo();
              setResult({ changed: false, text: c.undone });
            }}
          >
            {c.undo}
          </button>
        ) : null}
      </div>
    </section>
  );
}
