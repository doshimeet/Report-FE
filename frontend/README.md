# Development DataWorkBench frontend

The report-building interface for Development DataWorkBench. It is a single canvas where a user
requests a report, arranges widgets on a page, and generates the content.

> **Status: Phase 1 prototype.** Report data and generation are simulated in the browser
> unless the editor is connected to the Development DataWorkBench API (see below). The chat is simulated.

**Where the code lives.** The frontend is the `frontend/` folder of this repository. It is a
self-contained Next.js app with its own `package.json`, so every command below is run from
inside `frontend/`, not from the repository root. This README and
[DESIGN_DECISIONS.md](DESIGN_DECISIONS.md) are in that folder too.

For the interface spec (widget placement, page layouts, panes, state, accessibility), see
[DESIGN_DECISIONS.md](DESIGN_DECISIONS.md).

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
cd frontend
npm install
npm run dev
```

On Windows, run the setup script instead of `npm install`. It checks the machine (Node
version, npm registry and proxy, network, OneDrive, antivirus, path length), installs with
`npm ci`, stops if npm stalls, and writes the likely cause to `setup-logs\`:

```powershell
cd frontend
powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1
npm run dev
```

Add `-CheckOnly` to run only the checks. Keep the repo in a short path outside OneDrive,
such as `C:\dev\Report-FE`.

Open <http://localhost:3000>. The landing page links to the editor at `/canvas`, which
needs a signed-in user (see "Signing in" below). With no `.env.local`, the app runs on
sample data and the sign-in uses placeholder Entra values.

| Route      | What it is                                                        |
| ---------- | ----------------------------------------------------------------- |
| `/`        | Landing page with the animated hero                               |
| `/canvas`  | The editor (signed-in users only)                                 |
| `/reports` | List of reports (signed-in users only)                            |
| `/chat`    | Full-screen document chat, simulated (signed-in users only)       |
| `/redirect`| Return page of the Entra sign-in popup. Not meant to be visited. |

| Script              | What it does                    |
| ------------------- | ------------------------------- |
| `npm run dev`       | Start the dev server            |
| `npm run build`     | Production build                |
| `npm run start`     | Serve the production build      |
| `npm run lint`      | Run ESLint                      |
| `npm run typecheck` | Run the TypeScript compiler     |

## Connecting to the API

### The short way: `run.py`

From the repository root, `python3 run.py` does everything below for an API that someone shares with you. Put the token in `.env`
(it makes the file on the first run and tells you), and run it again. It checks that the API answers and accepts the token,
installs the packages the first time, picks a free port and starts the app. The root [README](../README.md) has the steps.

### By hand, against a shared API

The app calls its own `/api/v1`. A route of the app (`src/pages/api/v1/[...path].ts`) adds the shared token on the server and
forwards the call to the API, so the token never reaches the browser. Put these in `frontend/.env.local`:

```bash
API_UPSTREAM=https://atlas-studio-api.vercel.app/api/v1   # where the API lives
API_TOKEN=<the token>                                      # sent as "Authorization: Bearer <token>"
NEXT_PUBLIC_DATA_MODE=live                                 # every service calls the API, no sample data
NEXT_PUBLIC_AUTH_BYPASS=true                               # the sign-in button signs in a local user (dev only)
```

Leave `NEXT_PUBLIC_API_BASE_URL` unset. Then `npm run dev`. A wrong or missing token shows as 401, and a missing `API_UPSTREAM` or
`API_TOKEN` as "The API is not configured" (the server log says which). Anyone who can load the app can use the API through that
route: it is the shared-token design, fine for a team, not for the open internet.

### Against an API on this machine

Point the editor at the Development DataWorkBench API in `.env.local`:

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

## Signing in

Sign-in uses Microsoft Entra ID through MSAL. Set the app registration in `.env.local`:

```bash
NEXT_PUBLIC_ENTRA_CLIENT_ID=<application (client) ID>
NEXT_PUBLIC_ENTRA_AUTHORITY=https://login.microsoftonline.com/<tenant ID>
```

Without them the app falls back to placeholder values and real sign-in will not work. Add
`<origin>/redirect` as a single-page-application redirect URI in the Entra app registration.
For local work without Entra, set `NEXT_PUBLIC_AUTH_BYPASS=true`. If the API refuses the
signed-in user, an access screen replaces the app.

## Using the editor (`/canvas`)

- **New report:** on an empty canvas press "Describe your report", fill in the request
  form and press Continue. With the API off, the sample report appears on the canvas.
- **Request:** the header shows the request as the document title. Open it for the
  details, or use its link to edit the request (with the API on, to start a new report
  from it).
- **Arrange:** the left sidebar has an Outline tab (reorder, hide, select pages) and an
  Add tab (widgets, page layouts, page templates). Drag and resize widgets on the canvas,
  and edit the selected widget in the Properties pane on the right. The header pill
  switches between Freeform, Single-Page and Multi-Page layouts.
- **Generate:** the Generate button is in the dock at the bottom centre of the canvas and
  opens a drawer above it with progress, Finalise and Download PDF. Each widget shows its
  own state (waiting, loading, writing, done or failed with Retry).
- **Clear canvas:** in the dock. Removes every widget in one click, with an Undo message.
- **Panes:** the left sidebar and the Properties pane collapse. "Focus canvas" in the dock
  collapses them all. Choices are remembered in the browser.
- **Chat:** the chat button, bottom-right, opens a window. Clarification is not available yet. Its Full
  screen button opens the document chat at `/chat`, which is simulated.

## Project layout

```
src/
  atlas/
    canvas/       React Flow canvas adapter (the only code that imports React Flow)
    domain/       Pure TypeScript: widgets, layouts, outline, request, generation types
    features/
      auth/       Entra sign-in, session bridge, access screens
      editor/     Editor screen, request form, panes, dock, generate drawer
      evidence/   Evidence panel opened from a checked number
      landing/    Landing page and animated hero
      reports/    Reports list
      shell/      App bar, side navigation, footer
      widget-shell/  Widget frame and loading states
      widgets/    Individual widget types
    live/         Connection of the editor to the Development DataWorkBench API
    platform/     User-facing text (messages.ts)
    registries/   Widget, page template and proposal registries
    services/     The one place that calls the API (HTTP, errors, one file per service)
    state/        Zustand stores
  components/ui/  shadcn components and chart wrappers
  lib/            Shared helpers
  pages/          Next.js routes (/, /canvas, /reports, /redirect)
  styles/         Design tokens and global CSS
```

All user-facing strings live in `src/atlas/platform/messages.ts`.

Further design and API notes (rules, foundations, endpoint lists) are kept in
`frontend/docs/`. That folder is git-ignored, so it is not in a fresh clone: ask the team
for it, or read [DESIGN_DECISIONS.md](DESIGN_DECISIONS.md), which is self-contained.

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

## Next milestone: testing

There are no tests yet. No test runner is installed and `package.json` has no `test` script.
The only automated checks today are `npm run lint` and `npm run typecheck`. Testing is the
next milestone, in this order:

1. **Unit tests for `src/atlas/domain/`.** It is pure TypeScript, so it is the cheapest to
   cover and the riskiest to break: layout packing and page breaks, page layout presets,
   page templates, size snapping, and drop planning.
2. **Store tests for `src/atlas/state/`.** Draft, view and generation behaviour, including
   that layout mode and selection never change the report.
3. **Component tests** for the widget frame states (waiting, loading, writing, done, failed,
   hidden, proposed), the Outline reordering, and the Generate drawer.
4. **Accessibility checks.** An automated axe-core run on `/`, `/canvas` and `/reports`,
   then manual keyboard and screen reader passes.
5. **End-to-end tests** of the main path: describe a report, add and arrange widgets,
   generate, finalise, download the PDF.
6. **CI.** Run lint, typecheck and tests on every pull request.

The tooling is not chosen yet. Vitest with Testing Library, and Playwright for end-to-end
and axe, are the likely fit for this stack.
