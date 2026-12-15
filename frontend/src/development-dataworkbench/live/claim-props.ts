// What a designed widget passes to ClaimValue for a number the API made: its text as the API shows it,
// its verdict, and, when it passed, the button that opens its evidence. Nothing for a sample number.

import type { ClaimEvidence, ClaimVerdict } from "@/components/ui/claim-value";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { Mark } from "@/development-dataworkbench/services";

import { openClaim } from "./backend";

export function claimProps(
  mark: Mark | undefined,
  widgetId: string
): { display?: string; verdict?: ClaimVerdict; evidence?: ClaimEvidence; failedLabel?: string } {
  if (!mark) return {};
  return {
    display: mark.display,
    verdict: mark.verified ? "verified" : "failed",
    failedLabel: messages.live.notVerified,
    evidence: {
      getLabel: () => messages.live.openClaim(mark.display),
      onOpen: () => openClaim(mark.claim, widgetId),
    },
  };
}
