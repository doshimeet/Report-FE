"use client";

import { useState, type FormEvent } from "react";

import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import type { WidgetProposal } from "@/development-dataworkbench/domain/widget-proposal";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useProposalStore } from "@/development-dataworkbench/state/proposal-store";
import { Button } from "@/components/ui/button";
import { StaticChartsContext } from "@/components/ui/charts/static-charts";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";

const m = messages.widget.proposal;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// J1 step 6: Refine with AI on one widget. Two dialogs, mounted once in the editor: the request
// ("What should change?") and the proposal, current and proposed side by side with Accept and
// Reject. Nothing changes until Accept (14.1). Reads the proposal store, like the evidence panel
// reads its own. Focus goes back to the widget's actions button when a dialog closes (R-21); each
// decision is announced politely (R-19).
export function ProposalDialogs() {
  const requestingId = useProposalStore((state) => state.requestingId);
  const reviewingId = useProposalStore((state) => state.reviewingId);
  const proposals = useProposalStore((state) => state.proposals);
  const closeRequest = useProposalStore((state) => state.closeRequest);
  const closeReview = useProposalStore((state) => state.closeReview);
  const propose = useProposalStore((state) => state.propose);
  const decide = useProposalStore((state) => state.decide);
  const widgets = useDraftStore((state) => state.widgets);
  const [announcement, setAnnouncement] = useState("");

  const requesting = widgets.find((w) => w.id === requestingId) ?? null;
  const proposal = proposals.find((p) => p.id === reviewingId) ?? null;
  const reviewed = proposal ? (widgets.find((w) => w.id === proposal.widgetId) ?? null) : null;

  return (
    <>
      <RefineRequest
        // A new key per widget, so the typed text never carries over to another widget.
        key={`request-${requesting?.id ?? "none"}`}
        widget={requesting}
        onClose={closeRequest}
        onPropose={(text) => requesting && propose(requesting.id, text)}
      />
      <ProposalReview
        key={`review-${proposal?.id ?? "none"}`}
        proposal={proposal}
        widget={reviewed}
        onClose={closeReview}
        onDecide={(accept) => {
          if (!proposal || !reviewed) return "missing";
          const result = decide(proposal.id, accept);
          const title = reviewed.title || messages.widget.untitled;
          if (result === "accepted") setAnnouncement(m.announceAccepted(title));
          if (result === "rejected") setAnnouncement(m.announceRejected(title));
          return result;
        }}
      />
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}

/** Focus back on the widget's actions button: the menu item that opened the dialog is gone. */
function returnFocus(widgetId: string | undefined, event: Event) {
  const button = widgetId ? document.querySelector<HTMLElement>(`[data-widget-actions="${widgetId}"]`) : null;
  if (button) {
    event.preventDefault();
    button.focus();
  }
}

function RefineRequest({
  widget,
  onClose,
  onPropose,
}: {
  widget: WidgetModel | null;
  onClose: () => void;
  onPropose: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState(false);
  const [lastId] = useState(widget?.id);
  const title = widget ? widget.title || messages.widget.untitled : "";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim() === "") {
      setError(true);
      return;
    }
    onPropose(text);
  }

  return (
    <Sheet open={widget !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="center"
        aria-describedby={undefined}
        className="gap-4 p-6"
        onCloseAutoFocus={(event) => returnFocus(lastId, event)}
      >
        <SheetTitle className="pe-8 text-2xl leading-8 font-bold">{m.requestTitle(title)}</SheetTitle>
        <form noValidate onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="refine-text" className="text-[0.8125rem] font-semibold text-ink-muted">
              {m.requestLabel}
            </label>
            <Textarea
              id="refine-text"
              rows={3}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                if (error && event.target.value.trim() !== "") setError(false);
              }}
              aria-invalid={error}
              aria-describedby={error ? "refine-hint refine-error" : "refine-hint"}
              className={`text-base ${FOCUS}`}
            />
            <p id="refine-hint" className="text-[0.8125rem] leading-5 text-ink-muted">
              {m.requestHint}
            </p>
            {error ? (
              <p id="refine-error" className="text-sm font-semibold text-error">
                {m.requestError}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="outline" size="lg" onClick={onClose} className={`h-11 ${FOCUS}`}>
              {m.cancel}
            </Button>
            <Button type="submit" size="lg" className={`h-11 px-6 font-semibold ${FOCUS}`}>
              {m.propose}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function changeText(change: WidgetProposal["changes"][number]): string {
  switch (change.type) {
    case "visual":
      return m.changes.visual(messages.kinds[change.kind].label.toLowerCase());
    case "title":
      return m.changes.title;
    case "shorter":
      return m.changes.shorter;
    case "noted":
      return m.changes.noted;
  }
}

function ProposalReview({
  proposal,
  widget,
  onClose,
  onDecide,
}: {
  proposal: WidgetProposal | null;
  widget: WidgetModel | null;
  onClose: () => void;
  onDecide: (accept: boolean) => string;
}) {
  const [stale, setStale] = useState(false);
  const [lastId] = useState(proposal?.widgetId);
  const open = proposal !== null && widget !== null;
  const title = widget ? widget.title || messages.widget.untitled : "";
  const noChange = proposal?.changes.every((c) => c.type === "noted") ?? false;

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="center"
        aria-describedby="proposal-instruction"
        className="w-[min(64rem,calc(100vw-2rem))] gap-4 p-6"
        onCloseAutoFocus={(event) => returnFocus(lastId, event)}
      >
        {proposal && widget ? (
          <>
            <SheetTitle className="pe-8 text-2xl leading-8 font-bold">{m.reviewTitle(title)}</SheetTitle>
            <p id="proposal-instruction" className="text-base text-ink-muted">
              {m.instruction(proposal.instruction)}
            </p>
            <ul className="flex list-disc flex-col gap-1 ps-5 text-base">
              {proposal.changes.map((change, index) => (
                <li key={index}>{changeText(change)}</li>
              ))}
            </ul>
            <div className="grid min-h-0 gap-4 md:grid-cols-2">
              <Side label={m.current} widget={{ ...widget, ...proposal.before }} />
              <Side label={m.proposed} widget={{ ...widget, ...proposal.proposed }} highlight={!noChange} />
            </div>
            <p className="text-[0.8125rem] leading-5 text-ink-muted">{m.simulated}</p>
            {stale ? (
              <p role="alert" className="text-sm font-semibold text-error">
                {m.stale}
              </p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => onDecide(false)}
                className={`h-11 ${FOCUS}`}
              >
                {m.reject}
              </Button>
              <Button
                type="button"
                size="lg"
                aria-disabled={noChange || stale ? true : undefined}
                onClick={() => {
                  if (noChange || stale) return;
                  if (onDecide(true) === "stale") setStale(true);
                }}
                className={`h-11 px-6 font-semibold ${FOCUS}${noChange || stale ? " opacity-60" : ""}`}
              >
                {m.accept}
              </Button>
            </div>
          </>
        ) : (
          <SheetTitle className="sr-only">{m.reviewTitle("")}</SheetTitle>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** One side of the comparison: the widget's title, description and body, read only. */
function Side({ label, widget, highlight = false }: { label: string; widget: WidgetModel; highlight?: boolean }) {
  const { Body } = getWidgetDefinition(widget.content.kind);
  return (
    <section
      aria-label={label}
      className={`flex min-w-0 flex-col gap-2 rounded-xl border p-4 ${highlight ? "border-2 border-primary" : "border-line"}`}
    >
      <h3 className="text-xs font-bold tracking-wide text-ink-muted uppercase">{label}</h3>
      <p className="text-base font-bold text-ink-heading">{widget.title || messages.widget.untitled}</p>
      {widget.description ? <p className="text-sm text-ink-muted">{widget.description}</p> : null}
      {/* Drawn without animation: inside the dialog's fade-in the chart animation did not finish
          (bars and lines were missing), as in the print copy. */}
      <div className="h-64 min-h-0 overflow-x-hidden overflow-y-auto">
        <StaticChartsContext.Provider value={true}>
          <Body widget={widget} />
        </StaticChartsContext.Provider>
      </div>
    </section>
  );
}
