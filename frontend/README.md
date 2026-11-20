# Atlas Studio frontend

The report-building interface for Atlas Studio. It is a single canvas where a user
requests a report, arranges widgets on a page, and generates the content.

> **Status: Phase 1 prototype.** There is no backend yet. Report data, generation and
> the chat are simulated in the browser, and nothing is fetched or sent anywhere.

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

- Report data, generation and chat are mock; no API is connected.
- Report type and persona options are fixed lists until a config endpoint exists.
- Print output ignores generation states.
- Not yet tested: Safari, Firefox, screen readers and print preview.
- Fonts load from Google Fonts rather than being self-hosted.
