import { Check, CircleAlert } from "lucide-react"

import { cn } from "cn"

// PLACEHOLDER for the real ClaimValue (R-01). The claim-token format and the number-formatting
// rule shared with the verifier are open questions (RULES.md), so this formats from the raw value
// with Intl (R-07) and shows a badge only when the caller passes a verified verdict together with
// an evidence handler. With no verdict it renders the number with no badge, which is how R-02
// treats an unknown verdict. Every data number already goes through this component, so the real
// one can replace it in one place.
const formatters = {
  number: new Intl.NumberFormat("en-US"),
  // "percent" takes percentage points (27.3 renders as 27.3%), not a fraction. PROPOSED: one
  // fraction digit, which matches the hero fixtures. The verifier's expected format is open.
  percent: new Intl.NumberFormat("en-US", {
    style: "unit",
    unit: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }),
}

export type ClaimFormat = keyof typeof formatters
export type ClaimVerdict = "verified" | "unknown" | "failed"

export interface ClaimEvidence {
  /** Accessible name of the badge button, built from the formatted number (R-23: from the catalogue). */
  getLabel: (formattedValue: string) => string
  /** Called when the badge is activated; the trigger lets the caller return focus to it (R-21). */
  onOpen: (trigger: HTMLButtonElement) => void
}

export function ClaimValue({
  value,
  format = "number",
  verdict = "unknown",
  evidence,
  display,
  failedLabel,
  className,
}: {
  value: number
  format?: ClaimFormat
  verdict?: ClaimVerdict
  evidence?: ClaimEvidence
  /** The number as the source shows it, which the verifier checked. Shown as it is, not formatted again. */
  display?: string
  /** Read out after a number that failed its check (R-23: from the catalogue). */
  failedLabel?: string
  className?: string
}) {
  const text = display ?? formatters[format].format(value)
  if (verdict === "failed") {
    return (
      <span
        data-claim-verdict={verdict}
        className={cn("inline-flex items-center gap-1 whitespace-nowrap text-error tabular-nums", className)}
      >
        {text}
        <CircleAlert aria-hidden className="size-[0.7em] shrink-0" />
        {failedLabel ? <span className="sr-only">{failedLabel}</span> : null}
      </span>
    )
  }
  const showBadge = verdict === "verified" && evidence !== undefined

  return (
    <span
      data-claim-verdict={verdict}
      className={cn(
        "tabular-nums",
        showBadge && "inline-flex items-center gap-1 whitespace-nowrap",
        className
      )}
    >
      {text}
      {showBadge ? (
        <button
          type="button"
          aria-label={evidence.getLabel(text)}
          onClick={(event) => {
            event.stopPropagation()
            evidence.onOpen(event.currentTarget)
          }}
          className="inline-grid size-[1.0625rem] shrink-0 cursor-pointer place-items-center rounded-full bg-success text-card outline-none transition-colors hover:bg-success/85 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Check aria-hidden className="size-2.5" strokeWidth={3} />
        </button>
      ) : null}
    </span>
  )
}
