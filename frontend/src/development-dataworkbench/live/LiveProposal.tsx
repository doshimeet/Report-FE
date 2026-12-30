import { useEffect, useRef, useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";

import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiWidget, ChartContent, ElementContent, Proposal } from "@/development-dataworkbench/services";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { Button } from "@/components/ui/button";
import { StaticChartsContext } from "@/components/ui/charts/static-charts";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";

import { answerProposal, refine, useLive } from "./backend";
import { LiveWidgetBody } from "./LiveWidget";

const p = messages.widget.proposal;
const m = messages.live.refine;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const close = () => useLive.setState({ refiningId: null });

/** What went wrong, taken from the notice at the top of the screen, which this dialog covers. */
function takeNotice(): string | null {
  const { notice } = useLive.getState();
  useLive.setState({ notice: null });
  return notice;
}

// Refine with AI on one widget, with the API (C15 to C18). One dialog: it asks what should change, waits
// for the AI model, then shows the widget as it is and as proposed. Nothing changes until Accept (R-12).
// Closed while the model works, the proposal waits on the widget instead.
export function LiveProposal() {
  const id = useLive((state) => state.refiningId);
  const widget = useDraftStore((state) => state.widgets.find((entry) => entry.id === id));
  const [said, setSaid] = useState("");
  const api = widget && "api" in widget.content ? widget.content.api : null;
  const proposal = api?.proposal ?? null;
  const open = Boolean(widget && api);
  const lastId = useRef<string | null>(null);
  useEffect(() => {
    if (id) lastId.current = id;
  }, [id]);
  const title = widget?.title || messages.widget.untitled;

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => (next ? undefined : close())}>
        <SheetContent
          side="center"
          aria-describedby={undefined}
          className={`gap-4 p-6 ${proposal ? "w-[min(64rem,calc(100vw-2rem))]" : ""}`}
          onCloseAutoFocus={(event) => {
            // The menu item that opened the dialog is gone: focus goes back to the widget's menu (R-21).
            const button = document.querySelector<HTMLElement>(`[data-widget-actions="${lastId.current}"]`);
            if (!button) return;
            event.preventDefault();
            button.focus();
          }}
        >
          <SheetTitle className="pe-8 text-2xl leading-8 font-bold">
            {proposal ? p.reviewTitle(title) : p.requestTitle(title)}
          </SheetTitle>
          {widget && api ? (
            proposal ? (
              <Review
                key={proposal.id}
                widget={widget}
                api={api}
                proposal={proposal}
                onAnswered={(accepted) => {
                  close();
                  setSaid(accepted ? p.announceAccepted(title) : p.announceRejected(title));
                }}
              />
            ) : (
              <Request key={widget.id} widgetId={widget.id} api={api} />
            )
          ) : null}
        </SheetContent>
      </Sheet>
      <p role="status" className="sr-only">
        {said}
      </p>
    </>
  );
}

/** What can be asked with one press. It only fills the field, so the author can still change it. */
function ideasFor(api: ApiWidget): string[] {
  const ideas = [m.idea.shorter, m.idea.plain];
  if (api.type !== "kpi") ideas.push(m.idea.trend, m.idea.recent);
  if (api.type === "chart") {
    const chart = api.content as ChartContent;
    for (const type of ["bar", "line"] as const) {
      if (chart.chart_type !== type && chart.allowed_chart_types.includes(type)) ideas.push(m.idea[type]);
    }
  }
  return ideas;
}

function Request({ widgetId, api }: { widgetId: string; api: ApiWidget }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  // Fixed when the dialog opens: the widget has no content to look at while the job runs.
  const [ideas] = useState(() => ideasFor(api));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (working) return;
    if (text.trim() === "") {
      setError(p.requestError);
      field.current?.focus();
      return;
    }
    setError(null);
    setWorking(true);
    const done = await refine(widgetId, text);
    // Closed meanwhile: what went wrong stays at the top of the screen.
    if (done || useLive.getState().refiningId !== widgetId) return;
    setWorking(false);
    setError(takeNotice());
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="refine-text" className="text-[0.8125rem] font-semibold text-ink-muted">
          {p.requestLabel}
        </label>
        <Textarea
          ref={field}
          id="refine-text"
          rows={3}
          maxLength={1000}
          value={text}
          readOnly={working}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          aria-invalid={error !== null}
          aria-describedby={error ? "refine-hint refine-error" : "refine-hint"}
          className={`text-base ${FOCUS}`}
        />
        <p id="refine-hint" className="text-[0.8125rem] leading-5 text-ink-muted">
          {m.hint}
        </p>
        {error ? (
          <p id="refine-error" role="alert" className="text-sm font-semibold text-error">
            {error}
          </p>
        ) : null}
      </div>
      {working ? null : (
        <div role="group" aria-label={m.ideas} className="flex flex-wrap gap-2">
          {ideas.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => {
                setText(idea);
                setError(null);
                field.current?.focus();
              }}
              className={`rounded-button border border-border bg-card px-3 py-1 text-sm hover:bg-accent pointer-coarse:min-h-11 ${FOCUS}`}
            >
              {idea}
            </button>
          ))}
        </div>
      )}
      <div role="status">
        {working ? (
          <p className="flex items-start gap-2 text-sm text-ink-muted">
            <LoaderCircle aria-hidden className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none" />
            {m.working}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="outline" size="lg" onClick={close} className={`h-11 ${FOCUS}`}>
          {working ? m.close : p.cancel}
        </Button>
        {working ? null : (
          <Button type="submit" size="lg" className={`h-11 px-6 font-semibold ${FOCUS}`}>
            {m.ask}
          </Button>
        )}
      </div>
    </form>
  );
}

/** The widget with what was proposed in place. */
function proposedOf(widget: WidgetModel, api: ApiWidget, proposal: Proposal): WidgetModel {
  const content = proposal.content ? ({ ...api.content, ...proposal.content } as ElementContent) : api.content;
  return {
    ...widget,
    title: proposal.title ?? widget.title,
    content: {
      ...widget.content,
      api: { ...api, content, insight: proposal.insight ?? api.insight, verified: proposal.verified },
    } as WidgetModel["content"],
  };
}

function changesOf(widget: WidgetModel, { title, content, insight }: Proposal): string[] {
  const changes: string[] = [];
  if (title && title !== widget.title) changes.push(m.changed.title);
  if (content && "blocks" in content) changes.push(m.changed.text);
  if (content && "chart_type" in content && content.chart_type) {
    changes.push(m.changed.chart(messages.live.chartTypes[content.chart_type]));
  }
  if (insight) changes.push(m.changed.insight);
  return changes;
}

function Review({
  widget,
  api,
  proposal,
  onAnswered,
}: {
  widget: WidgetModel;
  api: ApiWidget;
  proposal: Proposal;
  onAnswered: (accepted: boolean) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const start = useRef<HTMLParagraphElement>(null);
  // The form that had the focus is gone once the proposal is here, so the focus moves to its first line.
  useEffect(() => start.current?.focus(), []);

  async function answer(accept: boolean) {
    if (sending) return;
    setSending(true);
    setError(null);
    if (await answerProposal(proposal.id, accept)) return onAnswered(accept);
    setSending(false);
    setError(takeNotice());
  }
  const count = proposal.verified;

  return (
    <>
      <p ref={start} tabIndex={-1} className="text-base break-words text-ink-muted outline-none">
        {p.instruction(proposal.instruction)}
      </p>
      <ul className="flex list-disc flex-col gap-1 ps-5 text-base">
        {changesOf(widget, proposal).map((change) => (
          <li key={change}>{change}</li>
        ))}
      </ul>
      <div className="grid min-h-0 gap-4 md:grid-cols-2">
        <Side label={p.current} widget={widget} />
        <Side label={p.proposed} widget={proposedOf(widget, api, proposal)} highlight />
      </div>
      <p className={count && count.n < count.m ? "text-sm font-semibold text-error" : "text-sm text-ink-muted"}>
        {count && count.m > 0 ? m.verified(count.n, count.m) : m.noFigures}
      </p>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-error">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="outline" size="lg" disabled={sending} onClick={() => void answer(false)} className={`h-11 ${FOCUS}`}>
          {p.reject}
        </Button>
        <Button type="button" size="lg" disabled={sending} onClick={() => void answer(true)} className={`h-11 px-6 font-semibold ${FOCUS}`}>
          {p.accept}
        </Button>
      </div>
    </>
  );
}

/** One side of the comparison, read only. */
function Side({ label, widget, highlight = false }: { label: string; widget: WidgetModel; highlight?: boolean }) {
  return (
    <section
      aria-label={label}
      className={`flex min-w-0 flex-col gap-2 rounded-xl border p-4 ${highlight ? "border-2 border-primary" : "border-line"}`}
    >
      <h3 className="text-xs font-bold tracking-wide text-ink-muted uppercase">{label}</h3>
      <p className="text-base font-bold break-words text-ink-heading">{widget.title || messages.widget.untitled}</p>
      {/* Drawn without animation, which does not finish inside the dialog's fade-in, as in the print copy. */}
      <div className="h-72 min-h-0 overflow-x-hidden overflow-y-auto">
        <StaticChartsContext.Provider value={true}>
          <LiveWidgetBody widget={widget} bare />
        </StaticChartsContext.Provider>
      </div>
    </section>
  );
}
