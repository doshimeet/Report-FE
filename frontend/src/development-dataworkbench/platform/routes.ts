// The app's routes in one place, so a path changes here only (owner request 2026-12-10: the landing
// page lives at /home and the canvas editor inside /workspace). "/" and "/canvas" redirect to these
// (see next.config.ts), so old links and bookmarks keep working.
export const ROUTES = {
  home: "/home",
  /** The workspace: the report canvas editor. */
  workspace: "/workspace",
  /** The way into the workspace: Guided or Freeform (owner request 2026-12-11). */
  start: "/start",
  /** The guided report, one step at a time (owner request 2026-12-10). */
  guided: "/guided",
  reports: "/reports",
  chat: "/chat",
  /** A dashboard to read, not to edit: /products/{id}, with the id of a saved version. */
  products: "/products",
} as const;
