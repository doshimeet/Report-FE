// Pure TypeScript: no React in the domain layer (R-28).
//
// The widget anatomy of the Product and Solution Design (section 6.3): the fields a widget carries
// besides its title, content and layout. Most are owned by the server (verification, data version,
// classification, quality score, analytics). Until the server returns them they are null, never
// guessed (R-39). The browser fills only what it knows: who created the widget, when, whether it
// was generated or written by hand, and the version it is at (SIMULATED until the server mints
// versions).
//
// Not stored here:
// - Widget ID: `WidgetModel.id`.
// - Type: `content.kind`, from the widget registry (R-29).
// - Visual template ID: derived from the content, see `visualTemplateOf`, so it can never disagree
//   with what is drawn.
// - Title, description, content, citation: on `WidgetModel`.
// - Visibility: `hidden` on the widget; "maximised" is the expand dialog, a view state (R-30); a
//   deleted widget sits in the draft store's undo buffer.

import type { WidgetModel, WidgetPatch } from "./widget";

/** How the content came to be (6.3 "Authorship"). */
export const AUTHORSHIPS = ["generated", "user-edited", "user-authored"] as const;
export type Authorship = (typeof AUTHORSHIPS)[number];

/** Where a widget can be published (the "Route" of the personas table, 4.2). Computed by the
 *  server from the sources. */
export const WIDGET_ROUTES = ["internal", "external"] as const;
export type WidgetRoute = (typeof WIDGET_ROUTES)[number];

export interface WidgetPerson {
  id: string;
  name: string;
}

/** Topics, economies and indicators, for search and the knowledge graph. */
export interface WidgetTags {
  topics: string[];
  economies: string[];
  indicators: string[];
}

export interface WidgetAnalytics {
  views: number;
  uses: number;
  feedback: number;
}

export interface WidgetAnatomy {
  /** The immutable version of the content. A new one comes with generation, regeneration and an
   *  accepted proposal, never with an edit being typed or a layout change (R-14). Null until known:
   *  the API does not return a widget version yet (only `row_version`, which is a write guard). */
  versionId: string | null;
  /** The analytical context the widget belongs to. Server-owned. */
  contextId: string | null;
  /** Zero or more data queries. Text-only widgets may have none. Server-owned. */
  queryIds: string[];
  authorship: Authorship;
  createdBy: WidgetPerson | null;
  /** ISO time the widget was created. */
  createdAt: string | null;
  /** The approving reviewer, once reviewed. Server-owned. */
  verifiedBy: WidgetPerson | null;
  /** ISO time the data was last fetched. */
  lastRefreshedAt: string | null;
  /** The source data version, for change detection. Server-owned. */
  dataVersion: string | null;
  /** Computed from the sources. The values are not agreed yet (R-39), so the text is shown as
   *  given. Server-owned. */
  classification: string | null;
  route: WidgetRoute | null;
  /** Derived from the GRACE data-quality findings. Server-owned. */
  qualityScore: number | null;
  tags: WidgetTags;
  /** Views, uses and feedback. Server-owned. */
  analytics: WidgetAnalytics | null;
}

export const EMPTY_TAGS: WidgetTags = { topics: [], economies: [], indicators: [] };

/** A new anatomy. Everything the browser cannot know starts as null. */
export function newAnatomy(init: {
  authorship: Authorship;
  createdBy: WidgetPerson | null;
  createdAt: string | null;
  versionId?: string | null;
  tags?: WidgetTags;
}): WidgetAnatomy {
  return {
    versionId: init.versionId ?? null,
    contextId: null,
    queryIds: [],
    authorship: init.authorship,
    createdBy: init.createdBy,
    createdAt: init.createdAt,
    verifiedBy: null,
    lastRefreshedAt: null,
    dataVersion: null,
    classification: null,
    route: null,
    qualityScore: null,
    tags: init.tags ?? EMPTY_TAGS,
    analytics: null,
  };
}

/** The authorship a widget starts with: sample-data and proposed widgets are filled by
 *  generation, everything else is written by the person. */
export function initialAuthorship(widget: Pick<WidgetModel, "isSample" | "proposed">): Authorship {
  return widget.isSample || widget.proposed ? "generated" : "user-authored";
}

/** The widget's anatomy, or one inferred from the widget for data saved before the anatomy
 *  existed (stored versions, fixtures). Never null. */
export function anatomyOf(widget: WidgetModel): WidgetAnatomy {
  return (
    widget.anatomy ??
    newAnatomy({ authorship: initialAuthorship(widget), createdBy: null, createdAt: null })
  );
}

/** The widget with an anatomy: kept when it has one, otherwise a new one created now. */
export function withAnatomy(
  widget: WidgetModel,
  createdBy: WidgetPerson | null,
  now: string,
  versionId: string
): WidgetModel {
  if (widget.anatomy) return widget;
  return {
    ...widget,
    anatomy: newAnatomy({
      authorship: initialAuthorship(widget),
      createdBy,
      createdAt: now,
      versionId,
    }),
  };
}

const CONTENT_FIELDS = ["title", "description", "citation", "content"] as const;

/** Whether a patch changes what the widget says (not only its layout). */
export function isContentPatch(patch: WidgetPatch): boolean {
  return CONTENT_FIELDS.some((field) => field in patch);
}

/** The anatomy after the person edits the content: generated content becomes user-edited. The
 *  version does not change: an edit updates the draft only (R-14). */
export function anatomyAfterEdit(anatomy: WidgetAnatomy, patch: WidgetPatch): WidgetAnatomy {
  if (!isContentPatch(patch) || anatomy.authorship !== "generated") return anatomy;
  return { ...anatomy, authorship: "user-edited" };
}

/** The anatomy after a generation (or regeneration) run fills the widget: generated content, a new
 *  version, fresh data. */
export function anatomyAfterGeneration(
  anatomy: WidgetAnatomy,
  run: { versionId: string; at: string; tags?: WidgetTags }
): WidgetAnatomy {
  return {
    ...anatomy,
    authorship: "generated",
    versionId: run.versionId,
    lastRefreshedAt: run.at,
    tags: run.tags ?? anatomy.tags,
  };
}

/** The anatomy after the person accepts an AI proposal: a new version (an accepted proposal replaces
 *  the draft). Generated content stays generated; content the person wrote becomes user-edited,
 *  since it is now partly theirs and partly the assistant's. The data is not refetched. */
export function anatomyAfterProposal(anatomy: WidgetAnatomy, versionId: string): WidgetAnatomy {
  return {
    ...anatomy,
    versionId,
    authorship: anatomy.authorship === "user-authored" ? "user-edited" : anatomy.authorship,
  };
}

/** The visual template (6.3): the drawing of a visual widget, null for text. It is read from the
 *  content, so switching bar, line or map changes it with no second field to keep in step. */
export function visualTemplateOf(widget: WidgetModel): string | null {
  const { content } = widget;
  switch (content.kind) {
    case "text":
    case "richtext":
    case "narrative":
      return null;
    case "chart":
      return content.api.content && "chart_type" in content.api.content
        ? content.api.content.chart_type
        : "chart";
    default:
      return content.kind;
  }
}
