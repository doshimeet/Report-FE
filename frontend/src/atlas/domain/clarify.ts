// Pure TypeScript: no React in the domain layer (R-28).
// The shapes of the clarifying questions and of name-to-code resolution. The backend will send them
// (the Data360 MCP search); the demo builds them in demo/clarify.ts.

export interface ClarifyOption {
  id: string;
  label: string;
  /** The source code the choice resolves to, when it has one. */
  code?: string;
}

export interface ClarifyQuestion {
  id: "indicator" | "period";
  prompt: string;
  options: ClarifyOption[];
}

/** A name from the request and the source code it resolves to. */
export interface Resolution {
  kind: "economy" | "indicator";
  name: string;
  code: string;
}
