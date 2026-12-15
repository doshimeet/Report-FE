# Frontend spec sheet

What the Development Data Workbench frontend is, how it is laid out, and the values it uses. This covers
the user interface only. For setup and scripts see [README.md](README.md).

**Labels.** *Decided* means required by the Phase 1 spec or chosen by the project owner.
*Proposed* means a value the team is using that has not been formally signed off (sizes,
spacing, breakpoints, page presets). Proposed values can change; the code marks them with
`PROPOSED` comments. Rule IDs such as `R-17` refer to the UI rules cited in code comments.

---

## 1. Overview

| Item | Spec |
| --- | --- |
| Product | A single canvas where a user describes a report, arranges widgets on pages, generates content, and prints it to PDF |
| App type | Standalone Next.js app (Pages Router), React 19, TypeScript |
| UI kit | Tailwind CSS 4, shadcn/ui (new-york style, Radix), lucide-react icons |
| Canvas | React Flow (`@xyflow/react`), wrapped by an adapter |
| Charts | Recharts through the shadcn chart component |
| State | Zustand |
| Scope | Phase 1 only: no maps, infographics, imported widgets, Word/HTML export, sharing, comments or persona toggle. PDF only |
| Sample data | Anything not from a real source is labelled as sample data (R-37) |

## 2. Screens

| Route | Screen | Access |
| --- | --- | --- |
| `/` | Landing page with a scripted animated hero (cursor, widgets, charts) | Public |
| `/canvas` | The editor | Signed-in users; others are sent to `/` |
| `/reports` | Reports list | Signed-in users; others are sent to `/` |
| `/redirect` | Sign-in popup return page | Technical, not visited by hand |

**App shell.** 56px navy app bar with logo and wordmark; left navigation rail (Home, Editor,
Reports; Editor and Reports show only when signed in). Below 1024px the rail becomes a menu
sheet. Only routes that exist are listed.

## 3. Editor layout *(sizes proposed)*

| Region | Size | Contents |
| --- | --- | --- |
| Header | 56px | Back, home, request as document title (expands to details and an edit link), layout-mode pill, PDF button, account menu |
| Sub-bar | 38px | Sidebar toggle, live count of pages and widgets, PDF hint. Layout mode moves here below 1024px |
| Left sidebar | 260px | Two tabs: **Outline** (ordered list, reorder, hide, select pages) and **Add** (widget palette, page layouts, page templates as foldable sections) |
| Canvas | fills | Dot-grid canvas with page frames behind widgets |
| Dock | floating, bottom centre | Add widget menu, Focus, Clear, zoom controls, Generate |
| Generate drawer | 350px wide | Opens above the dock, right-aligned |
| Properties pane | 20rem | Right side, only while a widget is selected. Common fields, then the widget type's own editor |
| Chat | bottom-right | Button that opens a chat window (a shell; clarification is not available). Full screen opens the simulated chat at `/chat` |
| Request sheet | modal | The new-report form |

**Panes.**

| Pane | Default | Remembered |
| --- | --- | --- |
| Left sidebar | Open at 1024px and wider, closed below | Per browser |
| Properties pane | Open at 1280px and wider, closed below | Per browser |
| Layout controls | Open everywhere | Per browser |

"Focus canvas" collapses every pane; pressing it again restores them. Width changes animate
only when the user has not asked for reduced motion. A closed pane is `inert`, so its
controls leave the tab order and the accessibility tree.

**Clear canvas** removes every widget at once and shows an Undo message instead of a
confirmation dialog.

## 4. Widgets

### Types

| Kind | Source | Editor |
| --- | --- | --- |
| text | Built in the browser | Text editor |
| bar | Built in the browser | Category data editor |
| scatter | Built in the browser | Scatter data editor |
| pie | Built in the browser | Category data editor |
| narrative, kpi, chart, table | Supplied as finished content and rendered, not authored | Description and citation fields are not offered |

### Registry

Widget types are entries in `registries/widget-registry.tsx` (R-29). An entry gives the label,
icon, defaults for a new widget, a body component and an optional type-specific editor. The
canvas, palette, outline, shell and properties panel only read the registry, so **a new widget
type is added by adding one entry and nothing else**. Page templates are registered the same way.

### Widget model

| Field | Meaning |
| --- | --- |
| `size` | `third`, `half` or `full` |
| `width`, `height` | Optional custom size; override the preset size and default height |
| `position` | Freeform position |
| `placement` | Optional pinned place in the report modes |
| `pageBreakBefore` | Starts a new page in the multi-page report and PDF |
| `hidden` | Drawn dimmed, still selectable, left out of the PDF and counts |
| `proposed` | A planned place with no content yet; shows "no data yet" |
| `isSample` | Content is sample data |
| `title`, `description`, `citation` | Common text fields; citation is shown as given |

### Widget frame and states

Every widget sits in one shared frame (title, content, source line, evidence entry).

| State | Display |
| --- | --- |
| Waiting, loading, writing | Skeleton or progress text |
| Done | Content |
| Failed | Reason and a Retry button; never stale or placeholder data; the rest of the report stays usable |
| Hidden | Dimmed, selectable |
| Proposed | "No data yet" |

The stage is data held in a store, so any state can be shown without running a generator
(R-27). Only one widget is edited in place at a time, and its resize handle is hidden while
it is edited.

### Numbers

Every data number renders through `ClaimValue` (R-01), which shows the number and a
"verified" badge when a verdict is present. The UI shows a verdict and never works one out:
a missing or unknown verdict shows the number with no badge and no failure mark. Chart points
and table cells are bound to a number the same way, and each chart has a data table.
Axis tick labels are not data numbers.

## 5. Widget placement

Placement is derived from the widgets and never overwrites them.

### Sizes *(proposed)*

| Size | Width |
| --- | --- |
| third | 304 |
| half | 468 |
| full | 960 |

Page content is 960 wide with 24 gaps, so a row is three thirds, two halves or one full widget.

| Value | Spec |
| --- | --- |
| Default height | 380 |
| Custom height | 240 to 784 (two rows plus the gap) |
| Custom width | A third (304) to full (960) |
| Snap | A dragged edge within 8 units of a preset width or the default height snaps to it |
| Preset after a custom size | `size` follows the nearest preset so layouts still work; picking a preset in the Size control clears the custom values |

### Layout modes

A mode is view state: it changes how widgets are drawn, never what is stored.

| Mode | Behaviour |
| --- | --- |
| Freeform | Each widget sits where it was dragged |
| Single-Page Report | Widgets flow into rows on one page in report order; dragging reorders; page breaks ignored |
| Multi-Page Report | Same flow across pages; page breaks honoured; matches the PDF |

Switching modes never overwrites freeform positions; switching back restores them exactly.

### Rules

| Rule | Spec |
| --- | --- |
| Reading order | Order of the draft array. New widgets are appended. The Outline reorders it |
| Freeform dragging | Never changes the report order |
| Hidden widgets | Keep their place in the flow so pages stay stable; excluded only from outputs |
| Drop in a report mode | If there is free room under the pointer the widget is pinned there; otherwise it takes that spot in the order and flows to the next free place |
| Overlap | No two widgets overlap |
| Pinned widgets | Keep their place; flowing widgets arrange around them |
| Layout changes | Moving, resizing, hiding and page breaks never count as content changes |

### Keyboard path

The canvas is not the accessible way to arrange a report (R-17). The Outline reorders and
hides widgets and selects and deletes pages. The Size control and the Width and Height fields
replace resize dragging. Charts, editors and scrollable text inside a widget do not start a
canvas drag or zoom.

## 6. Pages *(proposed)*

| Item | Value |
| --- | --- |
| Page frame width | 1024 (960 content plus 32 padding each side) |
| Header band | 48 high: page title and "n of m" |
| Gap between pages | 72 |
| Gap between rows | 24 |
| Landscape page | 2 widget rows |
| Portrait page | 3 widget rows, same width, roughly a letter sheet |
| Minimum | One page is always shown, even with no widgets |
| Frames | Decorative (aria-hidden); clicking a frame or its header selects the page |
| Selected page | Page layouts and templates apply to it |

## 7. Page layout presets *(proposed)*

A preset is a grid of slots for one page. Applying one changes widget sizes only; positions
are untouched. Every row adds up to a full row.

| Preset | Rows |
| --- | --- |
| full | full |
| two | half, half |
| three | third, third, third |
| hero-two | full / half, half |
| hero-three | full / third, third, third |
| grid-2x2 | half, half / half, half |
| grid-3x2 | 3 thirds / 3 thirds |
| two-three | half, half / third, third, third |

Widgets take slots in reading order and cycle when there are more widgets than slots. Empty
slots on the last page are drawn as dashed placeholder frames, which are not widgets and
never appear in the Outline, PDF or counts. Which column and width combinations are valid is
still open; the presets invent no rule beyond the three sizes.

## 8. Page templates *(proposed)*

A template is a ready-made page of at most two rows. It holds no content: titles and copy come
from the message catalogue and widget defaults from the registry. Applying one appends its
widgets after the existing ones.

| Template | Rows |
| --- | --- |
| text | text full / text half, text half |
| chart | bar full / text half, text half |
| text-chart | text half, bar half / scatter half, text half |
| text-diagram | text half, pie half / text full |

## 9. Generation and PDF (interface)

| Item | Spec |
| --- | --- |
| Generate | Dock button. First press starts a run and opens the drawer; afterwards it toggles the drawer. Disabled with a stated reason while a run is going or generation is blocked |
| Drawer | Progress, failures with Retry, Finalise, Download PDF. Not a modal |
| Progress | A run moves each widget through waiting, loading, writing and done or failed. A single widget can be retried alone |
| Announcements | One polite live-region message at the start and one at the end of a run, with the drawer open or not (R-19) |
| Evidence | A checked number opens an evidence panel by click, tap or keyboard, never hover alone (R-05) |
| Regenerate | Confirmation that names the widgets with user edits that would be replaced (R-16) |
| PDF | Needs a finalised, current version; the button explains why when off. Client-side stopgap: the whole report renders as multi-page sheets, off-screen and `inert`, and Download PDF calls `window.print()`. Generation states are not shown in print yet |

## 10. Code structure

```
src/atlas/
  domain/      pure TypeScript, no React: widgets, layout, page layouts, templates
  registries/  widget kinds, page templates, proposals
  state/       Zustand stores
  features/    screens and their components
  canvas/      adapter around React Flow
  platform/    messages.ts, the string catalogue
src/components/ui/   shadcn components and chart wrappers
src/pages/           Next.js routes
src/styles/          design tokens and global CSS
```

| Rule | Spec |
| --- | --- |
| Presentational components (R-27) | Data in through props, intent out through callbacks. One hook per screen reads the stores |
| Pure domain (R-28) | `domain/` imports no React |
| Import boundaries (R-28) | Only `canvas/reactflow` imports React Flow. Only the chart wrapper imports Recharts. A feature never imports another feature's internals |
| Registries (R-29) | New widget types and templates are additive |
| Strings (R-23) | No literal user-facing text in components; all in `messages.ts`. Logical CSS properties (`start`, `end`) keep right-to-left possible |
| Components (R-40) | shadcn/ui copied into `components/ui` and patched for accessibility and tokens. No other component or chart library without owner approval |

## 11. State

| Kind | Stores | Examples | Persisted |
| --- | --- | --- | --- |
| Draft (report content) | `draft-store`, `request-store`, `generation-store`, `finalise-store` | Widgets, page layout, request, run progress, versions | In memory |
| View (how it looks now) | `view-store`, `pane-prefs`, `evidence-store` | Selection, selected page, layout mode, open sections, open panes, widget being edited | Pane choices in `localStorage` only |
| Session | `session-store` | Signed-in user | Per tab |

Storage reads and writes are wrapped in try/catch so a blocked store never breaks the app.
Zoom, selection, open panels and layout mode are view state and are never part of the report (R-30).

## 12. Visual design and accessibility

| Item | Spec |
| --- | --- |
| Design system | Development Data Workbench: World Bank-style palette, Open Sans for text, Roboto Mono for numbers |
| Surfaces | Grey frame with white working panels; navy only in the app bar; one blue for action |
| Label | Says plainly it is an independent demo, not an official World Bank product |
| Tokens (R-34) | Colour and type come from `src/styles/globals.css`; never hardcoded in a component |
| Spacing, radius, shadows, breakpoints | Not defined by the design system; every such value here is proposed |
| Breakpoints in use *(proposed)* | 1024px (sidebar, menu sheet, layout-mode location) and 1280px (Properties pane) |
| Target | WCAG 2.1 AA (owner decision) |
| Labels and focus | Every control has a label; focus is always visible (solid outline over the tinted ring); dialogs and drawers move focus in and return it to the trigger |
| Meaning | Never colour alone: stage, selection and verification also use text or an icon (R-20) |
| Hover | No function depends on it |
| Motion | Pane and layout animation only when reduced motion is not requested |

**Not yet verified:** Safari, Firefox, screen readers, print preview and an automated axe-core run.
Do not claim compliance until those are done.

## 13. Open and out of scope

**Not built on purpose (Phase 1):** maps, infographics, imported widgets, Word and HTML
export, sharing, comments, locks, branding, a separate report view, a live persona toggle.

**Open, not guessed:**

- Which column and width combinations are valid on a page
- Spacing, radius, shadow, breakpoint and phone-layout values
- Whether a range picker can be added without summing numbers in the browser
- Whether `RequestSummary.tsx` and `LayoutToolbar.tsx` in `features/editor/`, which the editor no longer uses, should be removed

**Known interface gaps:** the chat is a shell; print output ignores generation states; fonts
load from Google Fonts instead of being self-hosted; report type and persona lists are fixed
in code.
