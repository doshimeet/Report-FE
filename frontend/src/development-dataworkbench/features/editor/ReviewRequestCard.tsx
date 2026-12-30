import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { cn } from "cn";

import { REVIEWERS, type Reviewer, type ReviewRequest } from "@/development-dataworkbench/domain/review";
import { formatDateTime } from "@/development-dataworkbench/features/evidence/format";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

const m = messages.finalise.review;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). J1 step 7: on the version card, ask a reviewer to approve the finalised
// version. Once asked, the card says who and when. A stale version cannot be sent for review: the
// owner finalises again first. Labelled controls (R-22), the error tied to the select (R-21).
export function ReviewRequestCard({
  request,
  stale,
  simulated,
  onRequest,
}: {
  request: ReviewRequest | null;
  stale: boolean;
  simulated: boolean;
  onRequest: (reviewer: Reviewer, note: string) => void;
}) {
  const [reviewerId, setReviewerId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const reviewer = REVIEWERS.find((r) => r.id === reviewerId);
    if (!reviewer) {
      setError(true);
      document.getElementById("review-reviewer")?.focus();
      return;
    }
    setError(false);
    onRequest(reviewer, note);
  }

  return (
    <section aria-labelledby="review-heading" className="flex flex-col gap-2 border-b border-border pb-3">
      <h4 id="review-heading" className="text-xs font-bold text-ink-heading">
        {m.heading}
      </h4>
      {request ? (
        <p role="status" className="text-xs leading-snug">
          {m.requested(request.reviewer.name, formatDateTime(request.requestedAt))}
        </p>
      ) : stale ? (
        <p className="text-[11px] leading-snug text-ink-muted">{m.staleNote}</p>
      ) : (
        <form noValidate onSubmit={submit} className="flex flex-col gap-2">
          <p className="text-[11px] leading-snug text-ink-muted">{m.intro}</p>
          <label htmlFor="review-reviewer" className="text-[11px] font-semibold text-ink-muted">
            {m.reviewer}
          </label>
          <select
            id="review-reviewer"
            value={reviewerId}
            aria-invalid={error}
            aria-describedby={error ? "review-error" : undefined}
            onChange={(event) => {
              setReviewerId(event.target.value);
              if (event.target.value) setError(false);
            }}
            className={cn("h-9 w-full rounded-button border border-input bg-card px-2 text-xs", FOCUS)}
          >
            <option value="">{m.choose}</option>
            {REVIEWERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          {error ? (
            <p id="review-error" className="text-[11px] font-semibold text-error">
              {m.error}
            </p>
          ) : null}
          <label htmlFor="review-note" className="text-[11px] font-semibold text-ink-muted">
            {m.note}
          </label>
          <textarea
            id="review-note"
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={cn("w-full rounded-md border border-input bg-card px-2 py-1 text-xs", FOCUS)}
          />
          <Button type="submit" size="xs" variant="outline" className={cn("w-fit", FOCUS)}>
            <Send aria-hidden />
            {m.send}
          </Button>
        </form>
      )}
      {simulated ? <p className="text-[11px] leading-snug text-ink-muted">{m.simulated}</p> : null}
    </section>
  );
}
