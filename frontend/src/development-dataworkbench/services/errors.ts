// The six error kinds the UI distinguishes (Spec F7.8). The UI shows catalogue text for the kind,
// never the server's free text. Every error from the server carries a correlation ID.

export const ERROR_KINDS = [
  "validation",
  "conflict",
  "access",
  "kill_switch",
  "unavailable",
  "unexpected",
] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

/** RFC 9457 problem details. Only the fields the client reads. */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  /** Machine-readable code, e.g. "not_finalised". OPEN: the exact field name is not agreed. */
  code?: string;
  correlationId?: string;
  /** Why figures cannot be calculated the way they were asked for, such as "mixed-units". */
  reason?: string;
  /** Present on 409: the server's current content, so the UI can offer a merge. */
  current?: unknown;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  constructor(
    readonly type: ErrorKind,
    readonly status: number,
    readonly code: string | null,
    readonly correlationId: string | null,
    readonly problem: ProblemDetails | null = null
  ) {
    super(`API ${status} ${type}${code ? ` (${code})` : ""}`);
    this.name = "ApiError";
  }
}

export function kindForStatus(status: number, problem: ProblemDetails | null): ErrorKind {
  if (problem?.code === "kill_switch") return "kill_switch";
  if (status === 400 || status === 422) return "validation";
  if (status === 409) return "conflict";
  if (status === 401 || status === 403) return "access";
  if (status === 503 && problem?.code === undefined) return "unavailable";
  if (status === 502 || status === 503 || status === 504) return "unavailable";
  return "unexpected";
}

/** Thrown in fixture mode for a call that has no fixture yet. The UI still uses its store there. */
export class NoFixtureError extends Error {
  constructor(operation: string) {
    super(`No fixture for ${operation}. Turn its service live or add a fixture.`);
    this.name = "NoFixtureError";
  }
}
