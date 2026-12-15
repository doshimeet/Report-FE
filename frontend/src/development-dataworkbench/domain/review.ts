// Pure TypeScript: no React in the domain layer (R-28).
//
// A review request (J1 step 7, J8): after finalising, the owner asks a reviewer to approve the
// version. SIMULATED: no review service exists, so the request is kept in the browser and nobody is
// notified. FIXTURE reviewers: the server will list who can review (subject matter experts, 4.2).

export interface Reviewer {
  id: string;
  name: string;
}

export const REVIEWERS: readonly Reviewer[] = [
  { id: "sample-country-economist", name: "Sample reviewer: Country economist" },
  { id: "sample-sector-specialist", name: "Sample reviewer: Sector specialist" },
  { id: "sample-data-steward", name: "Sample reviewer: Data steward" },
];

export interface ReviewRequest {
  reviewer: Reviewer;
  /** Optional words to the reviewer. */
  note: string;
  /** ISO time. */
  requestedAt: string;
  /** Only "requested" for now: the reviewer's side (approve, request changes, reject) is J8. */
  status: "requested";
}
