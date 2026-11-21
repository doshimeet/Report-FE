import { apiFetch } from "./http";
import { seg, serve } from "./serve";
import type { ClaimEvidence, ClaimsSummary, Id } from "./types";

/** C25: evidence for one number, loaded when a badge is activated. */
export function getClaim(claimId: Id): Promise<ClaimEvidence> {
  return serve("evidence", "getClaim", () => apiFetch(`/claims/${seg(claimId)}`));
}

/** C26: "n of m values verified". */
export function getClaimsSummary(versionId: Id): Promise<ClaimsSummary> {
  return serve("evidence", "getClaimsSummary", () => apiFetch(`/versions/${seg(versionId)}/claims/summary`));
}
