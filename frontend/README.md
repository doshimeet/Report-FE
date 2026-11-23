# Atlas Studio frontend

The report-building interface for Atlas Studio. It is a single canvas where a user
requests a report, arranges widgets on a page, and generates the content.

> **Status: Phase 1 prototype.** Report data and generation are simulated in the browser
> unless the editor is connected to the Atlas Studio API (see below). The chat is simulated.

## Stack

- [Next.js](https://nextjs.org) 16 (Pages Router) and React 19
- Tailwind CSS 4 with [shadcn/ui](https://ui.shadcn.com) (Radix primitives) and lucide-react icons
- [React Flow](https://reactflow.dev) (`@xyflow/react`) for the canvas
- [Recharts](https://recharts.org) for charts
- [Zustand](https://zustand.docs.pmnd.rs) for state
- TypeScript

## Getting started

Requires Node.js 20 or later.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The landing page links to the editor at `/canvas`.

| Script              | What it does                    |
| ------------------- | ------------------------------- |
| `npm run dev`       | Start the dev server            |
| `npm run build`     | Production build                |
| `npm run start`     | Serve the production build      |
| `npm run lint`      | Run ESLint                      |
| `npm run typecheck` | Run the TypeScript compiler     |

## Connecting to the API

Point the editor at the Atlas Studio API in `.env.local`:

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_API_LIVE=all
NEXT_PUBLIC_AUTH_BYPASS=true
```

With the API switched on, the request form starts empty and also asks for indicators.
Continue creates the report and the API plans its pages. Generate runs the API's jobs and
shows their progress, edits are saved as they are made, a checked number opens its source
in the evidence panel, and Finalise and Download PDF use the API's versions and export.
Edit request becomes "New report from this request". The editor needs all of its services
on: `catalog`, `intake`, `reports`, `pages`, `widgets`, `jobs`, `evidence` and
`versions`, which `all` covers. With any of them off it runs on sample data as before. The
connection is in `src/atlas/live/` and makes its calls through `src/atlas/services/`.

`NEXT_PUBLIC_API_SCOPE` is the scope of the token sent to the API. Left unset, the ID token
of the sign-in is sent. `NEXT_PUBLIC_AUTH_BYPASS` is for an API on this machine that runs
without Entra ID: the sign-in button then signs in a local user and no token is sent. A
production build ignores it.

## Using the editor (`/canvas`)

- **New report:** press the plus button on the canvas, fill in the request form and
  press Continue. The sample report appears on the canvas.
- **Request summary:** a bar under the app bar shows the request in one line. Expand it
  for the details, or use "Edit the request" to reopen the form.
- **Arrange:** add widgets from the left pane, drag and resize them on the canvas, and
  edit them in the Properties pane. Choose a freeform, single-page or multi-page layout.
- **Generate:** the Generate button sits bottom-right above the chat button. Each widget
  shows its own state (waiting, loading, writing, done or failed with Retry).
- **Clear canvas:** removes every widget in one click, with an Undo message.
- **Panes:** the left pane, Properties pane and layout controls each collapse.
  "Focus canvas" collapses them all. Choices are remembered in the browser.
- **Chat:** the chat button opens a window. Clarification is not available yet.

## Project layout

```
src/
  atlas/
    canvas/       React Flow canvas adapter
    domain/       Widgets, layouts, outline, request and generation types
    features/
      editor/     Editor screen, request form, summary, generate panel, panes
      landing/    Landing page
      shell/      App bar, side navigation, footer
      widget-shell/  Widget frame and loading states
      widgets/    Individual widget types
    live/         Connection of the editor to the Atlas Studio API
    platform/     User-facing text (messages.ts)
    registries/   Widget and template registries
    state/        Zustand stores
  components/ui/  shadcn components
  pages/          Next.js routes (/ and /canvas)
  styles/         Design tokens and global CSS
```

All user-facing strings live in `src/atlas/platform/messages.ts`.

## Design

The look follows the Knowledge Engine design system: a World Bank-style palette, Open
Sans and Roboto Mono, a 56px app bar, and a left navigation rail. Design tokens are
defined in `src/styles/globals.css`.

The interface targets WCAG 2.1 AA: every control has a label, focus is managed in
dialogs and panes, and state is shown with text or icons as well as colour.

## Known gaps

- The chat is mock. With the API switched on, the clarifying questions are skipped, the
  Reports page, the stop switch and page templates still work on browser data, and free
  placement, custom sizes, orientation and blank pages are not saved.
- Report type and persona options are fixed lists until a config endpoint exists.
- Print output ignores generation states.
- Not yet tested: Safari, Firefox, screen readers and print preview.
- Fonts load from Google Fonts rather than being self-hosted.
