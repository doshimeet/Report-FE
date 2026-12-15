# Progress: connecting Development DataWorkBench to the live API

Where the work stands, so a new session (or a new person) can pick it up. Last updated 2026-12-14.
Read this first, then check `git status` and `git log --oneline -5`: they are the truth if this file is out of date.

## The setup

| Part | Where | Notes |
|---|---|---|
| Shared live API | https://atlas-studio-api.vercel.app/api/v1 (docs: `/api/v1/docs`) | Shared bearer token. Everyone acts as one user, "Shared token". |

## How to run it

**Everything on this computer (the usual way):** the local backend, its worker and the frontend, in strict live mode:

```bash
cd ~/Desktop/KG-Report-BE && NEXT_PUBLIC_DATA_MODE=live python3 run.py --no-logs
```

- Open http://localhost:3000. API docs: http://localhost:8000/api/v1/docs.
- Stop it with `python3 run.py down`. Logs are in `KG-Report-BE/.run/logs/` (`api.log`, `worker.log`, `web.log`).
- Restart the backend after changing backend code: it does not reload by itself.
- The local backend runs with `AUTH_MODE=dev` (you are "Dev Author"), so it needs no token. Reports are saved in `KG-Report-BE/atlas.db`.

**The frontend against the shared Vercel API:** `cd frontend && npm run dev:live`, then http://localhost:3001.
- Needs `API_TOKEN=...` in `frontend/.env.local`. That file is gitignored. Never paste the token in chat or put it in code.
- The browser talks only to the app's own `/api/v1` route (`src/pages/api/v1/[...path].ts`), which adds the token on the server.

**Demo mode (sample data, all 12 designed widgets):** `npm run dev`, or alongside the live app:

```bash
cd frontend && NEXT_DIST_DIR=.next-demo NEXT_PUBLIC_DATA_MODE=demo npx next dev -p 3002
```

### Data modes

These are set by `NEXT_PUBLIC_DATA_MODE`, which is read in `src/atlas/services/config.ts`:

- **`live`:** only the API is used. Sample data must never appear.
- **`demo`:** sample data only.
- **Unset ("mixed"):** the services listed in `NEXT_PUBLIC_API_LIVE` are live, and the rest use samples.

`run.py` sets `NEXT_PUBLIC_API_LIVE=all`, so add `NEXT_PUBLIC_DATA_MODE=live` to get strict live mode.

## Tests

| What | Command | Last result |
|---|---|---|
| Typecheck | `cd frontend && npx tsc --noEmit -p .` | Clean |
| Lint | `npx eslint src e2e` | Clean |
| Live-mode tests | `npm run test:e2e:live` (own server on port 3100, mock API on 8788) | 12 of 12 pass |
| Demo-mode tests | `npx playwright test` | **Not rerun since the latest changes** (312 passed before them) |
| Backend tests | `cd ~/Desktop/KG-Report-BE && uv run pytest -q` | 552 pass, 1 fails |

Notes on the tests:

- **The demo suite reuses whatever runs on port 3000.** If `run.py`'s live frontend is up, the demo suite tests that instead. Stop it first, or point the suite at another port.
- **The backend's one failing test** (`test_api_docs`) also fails on their `main`: their saved API docs are out of date. `python -m scripts.make_docs` fixes it.
- **Disk space is very low:** 0.6 to 2 GB free out of 228 GB. Test runs have already failed with "no space left on device". Free space before long runs. Run Playwright with `--trace off` to write less.

## Done in this stretch of work

- **Committed:**
  - `b182848`: one app-wide data mode.
  - `51f57bb`: a live Reports list; sample code moved into `src/atlas/demo/` behind a lint rule; live-mode tests.
  - `cc8d626`: the image widget and text that fits its widget.
  - `d087e44`: the server-side proxy, plus fixes for new chat and the sample agent label.
- **Uncommitted, in the frontend** (`git status` lists them):
  - **The guided flow in live mode** sends its answers to the API: the chosen pages (`intake.pages`, with each template's layout), the sources and the external flag. The API plans the report, then generates it.
    - Before this, the guided flow made nothing in live mode.
    - Files: `live/backend.ts` (`createReport(fields, plan)`, `guidedPages`, `startGuided`), `live/use-live-flow.ts`, `features/editor/use-flow.ts`.
  - **Six widget types in live mode** instead of four. The 4-type list was a hard-coded `API_TYPES` in `live/backend.ts`.
    - The API's map and image use the kinds `live-map` and `live-image`, because `map` and `image` are the sample widgets. See `LIVE_KIND_OF` and `apiTypeOf` in `domain/widget.ts`.
  - **Live charts draw all five styles** (line, bar, area, pie, scatter), plus a live map, and a picture with upload and a text alternative. File: `live/LiveWidget.tsx`.
  - **New service calls:** `getPageTemplates` (`services/catalog.ts`), and `uploadImage` and `getImage` (`services/images.ts`).
  - **Wording:** the guided flow's last step no longer shows the sample cost estimate in live mode (`guidedFlow.summaryLive`).
  - **Eleven designed widgets in live mode, filled with the API's data** (rich text skipped for now):
    - The Add widget menu lists the designs: Text, Key figure, Stats card, Bar, Line, Area, Scatter, Pie, Table, Country map and Image. Each adds its API type; a chart design then saves its `chart_type`. See `DESIGN_SOURCE` in `live/designs.ts`.
    - The API's charts, key figures and tables are drawn with the designed widgets (`designedWidget` in `live/designs.ts`, `DESIGNED` in `live/LiveWidget.tsx`). Text, map and picture are drawn as before.
    - Charts with several economies: the designed bar, line and area charts draw one series each, with a legend and a data table column each (`seriesRows` in `components/ui/charts/line-chart.tsx`). A pie takes each economy's last value.
    - Every number keeps its verified tick and evidence button through `ClaimValue` (`live/claim-props.ts`). A number that failed its check shows a red warning mark (`verdict="failed"`).
    - Key figures: the API stores no "one or all" choice, so the switch (One / All) is kept in this browser (`useFigureViews`, localStorage key `atlas-figure-views`).
  - **Tests:** new live tests L6 (the guided flow reaches the API) and L7 (the eleven designs in the menu, the five chart styles, ticks with evidence, map and picture). The mock API learned reports, jobs, widgets and images.
  - **Guided flow and canvas, 2026-12-14** (uncommitted):
    - Step 1 asks "What topics should the report address?", with sample text in the box and three examples to start from.
    - The economies, period and indicators named in the request are chosen in step 3 (`domain/economies-in-text.ts`). In live mode step 3 needs at least one indicator: the API cannot plan a report without one.
    - Sources: Data360 only (`SOURCES` in `domain/request.ts`). The API's other chips added nothing: WDI is a database inside Data360, and uploads are not used in reports.
    - Freeform in the template step: no layout step, no pages sent to the API, and the canvas opens in freeform mode. Freeform reports are remembered in this browser (`atlas-freeform-reports`).
    - While a guided report is made, the canvas shows "Generating the data and layout" with its progress, and the chosen pages drawn ahead until the API's plan arrives (`live/GenerationOverlay.tsx`).
    - The header's request menu: Edit the request (back through the guided steps, filled in), New report from this request, Clear; full-width buttons whose text wraps. The API cannot change a stored report's request, so an edit makes a new report.
    - Widgets: the live map's parts each keep their height (the map at least 8rem), key figures size to the widget's own width (container queries), and nothing in a widget is drawn over anything else; a widget too small scrolls.
    - The Reports list no longer crashes on a report the API has no count for.
    - Test L8: Freeform, the overlay and Edit the request.
    - Chat checked against the local backend (rules, no AI model: `MODEL_URL` is empty): replies with Data360 numbers and ticks, Add to report makes a report. Fixed: the corner buttons covered the conversation (now their own row); large axis numbers were cut off (now short: 27.8T, `charts/axis-ticks.ts`).
- **Sidebar layout and brighter blues (2026-12-14, uncommitted).** After a design canvas the owner approved (https://claude.ai/artifact/JLaNNavEXGNoH9CSuHGLys):
    - New `shell/AppSidebar.tsx` and `shell/AppShell.tsx`. Home, Reports, Workspace, Guided report and Chat sit in a left sidebar from 1024px up; below that, the Menu sheet. The top bar is white (it was navy), and `TopTabs.tsx` is removed.
    - Home, Reports, Start, Guided and Chat are inside the shell. The workspace keeps its own full-width layout, now with a white header and a lighter sky rail.
    - Colours stay on the defined ones: `--brand` is the brighter `#0071bc` (it was `#004370`), `--chosen` follows it, `--page` is `#f5f9fc`, and the new `--sidebar-active` marks the current page.
    - Landing: the editor band and the footer are light (they were navy). Guided and Start are off the navy band.
- **Reviewer fixes (2026-12-14, evening, uncommitted).** Checked in the browser against the local backend; live tests 13 of 13 pass.
    - **Duplicate charts:** the cause was a backend left running since the morning, so `plan.py`'s no-repeat rule (backend PR doshimeet/KG-Report-BE#3) was not live. After a restart, three templates with one indicator give a text, one chart and one key figure.
    - **Generating screen covers the whole canvas** until the report is finished (`live/GenerationOverlay.tsx`). No empty or half-filled page shows behind it.
    - **Add widget is locked while a report is made:** the dock button, the Add tab cards and dropping onto the canvas (`addLocked` in `use-editor-screen.tsx`).
    - **One colour for every widget:** the text widget's pale blue (`WIDGET_HUE` in `domain/widget.ts`).
    - **Ticks beside the pencil** in place of the Verified and Done chips under each card (`widget-shell/WidgetTicks.tsx`). One grey tick: data arrived. Two blue ticks: every number verified; selecting them opens the evidence. Hover or focus shows a note.
- **Second round (2026-12-14, uncommitted):** the "n of m values verified" line under each title is gone (the ticks' note has the count). The Generate pop-up closes on any press outside it, or Escape (`CanvasDock`). The review request is out of the Generate pop-up for now (`ReviewRequestCard` is kept). One font scale in every widget body: 14px text, 12px labels, key figure at most 32px. The content section's default is 14 (was 16), and the live text widget follows the format bar's size.
- **Third round (2026-12-14, uncommitted):** no sidebar on the start choice (`/start`) or the chat: `AppShell sidebar={false}`, and the top bar then shows the logo and Menu at every width. The chat opens a new, empty chat unless the tab is carrying one on: a reload, or back from the report. It is kept in sessionStorage `dataworkbench.tab-chat` (`state/chat-store.ts`). The document picker under the chat's message box and the Documents tab in the chat's rail are both gone for now (DocumentList is kept).
- **Guided flow restyled after the owner's reference (2026-12-15, uncommitted):** a progress card with a pill for each step (green tick when done, and it goes back there), each step in a card, and on wide screens a "Building your report" panel with what is still needed and the answers so far (`features/guided/GuidedProgress.tsx`).
    - Indicators: 4 suggested from the request, the rest in a searchable dropdown (`guided/IndicatorChoices.tsx`).
    - Templates: always 3 recommended, whatever the report's length (it was 2 to 4), the other 4 behind "Show 4 more templates". Formal names with a description each; the canvas gallery uses the same names.
    - Sources: unchanged, Data360 only.
- **Real names (2026-12-14, uncommitted):** the World Bank globe (`public/brand/world-bank-globe.png`, cropped from the owner's image; there is no SVG yet) replaces the Entity Bank Troop logo everywhere and is the tab icon. The 2026-12-10 stand-in names are gone:
  - World Bank Group (WBG), World Bank, IFC, MIGA, IDA
  - World Bank Data360
  - Poverty and Inequality Platform
  - The landing disclaimer ("not a World Bank product…") is kept, now with the real name.
- **Name and empty description (2026-12-14, uncommitted):** the name is "Development Data Workbench" (was "DataWorkBench") in the frontend; the backend still says DataWorkBench. An empty report description now shows "No description provided. Please describe your report." as `role="alert"`, in the guided flow and the canvas request form.
- **Restarting the local stack:** after changing backend code, run `python3 run.py down`, then `NEXT_PUBLIC_DATA_MODE=live python3 run.py up`. Restarting only the API and worker while the frontend still runs makes `run.py` move the frontend to port 3001, and the API then refuses requests from 3000 (CORS).
- **Backend `.env.local`:** an `ATLAS_API_TOKEN` line at its end stopped the API from starting (the backend refuses settings it doesn't know). It is commented out, not deleted.
- **Uncommitted, in `~/Desktop/KG-Report-BE`.** The same change is saved as `Report-FE/backend-fixes.patch` for the backend team:
  1. **Chat replies run their numbers through the backend's number checker.** Before this, every chat number came back `verified: false` and showed a red warning mark. File: `app/chat.py`.
  2. **An image widget accepts its picture in an edit** (`PATCH /widgets/{id}/draft` with `{image_id, alt, fit}`), checking that the picture is the author's own. Files: `app/api/widgets.py`, `app/schemas.py`.
  3. Tests for both, in `tests/test_chats.py` and `tests/test_canvas.py`.

## Decisions taken

- **The app is called Development DataWorkBench** (renamed from Atlas Studio, 2026-12-14). Kept on purpose: the code folder `src/atlas/`, the browser storage keys `atlas-*`, the `ATLAS_API_*` settings in `.env`, and the shared API's address `atlas-studio-api.vercel.app`.

- **The token goes through a server-side proxy**, never into the browser.
- **Live mode never shows sample data.** The live tests watch for the words sample, simulat and fixture at any moment.
- **The user commits.** Claude gives the commit commands and does not commit. No `Co-Authored-By` lines.
- **Don't delete reports or chats on the shared Vercel API without asking:** every tester shares one identity there.
- **Live mode is the focus.** Check changes with the live tests and in the browser; the demo-mode suite only when asked.
- **`start-local.sh` isn't part of this work.** Leave it out of commits.

## Next steps

1. **Rich text, filled with real data:** needs the backend's `narrative` to keep formatting (lists, bold, links). Today it keeps only paragraphs and headings.
2. **Commit.** Live mode is the focus: the demo-mode suite is skipped unless asked (it needs its own server on another port and about 400 MB of disk). Suggested split:
   - the frontend changes as one commit;
   - the new tests with it;
   - the backend patch goes to the backend team.
3. **AI model in the chat:** planned in `AI-CHAT-PLAN.md`, waiting for the model to be confirmed. Nothing built.
4. **Edit a report's request in place** needs a backend route (for example `PATCH /reports/{id}` with a new intake, then a new plan and generate). Today editing makes a new report.
5. **Questions for the backend team:**
   - What runs the Vercel API, and is a worker running alongside it? Generate and export need one. Chat replies run in a thread that Vercel may stop.
   - The out-of-date API docs test.
   - Sign-in with Entra ID before real users.
   - No paging on `GET /reports`.
6. **Frontend cleanup:**
   - The stop switch is `/admin/ai-work`, but the frontend calls `/admin/kill-switch`.
   - Eight old service functions point to paths the API doesn't have, and no screen uses them: claims summary, clarify, `GET /pages/{id}`, page versions, report regenerate, and `GET /widgets/{id}`.

## Useful places in the code

- `src/atlas/services/`: one file per API area. `serve()` picks the live call or the fixture.
- `src/atlas/live/`: the editor's connection to the API.
  - `backend.ts`: create, plan, generate, edits and the job stream.
  - `LiveWidget.tsx`: how API widgets are drawn.
  - `designs.ts`: the eleven designs, what each adds, and API data to design data.
  - `widget-model.ts`: API widget to canvas widget.
  - `mode.ts`: `LIVE`.
- `src/atlas/registries/widget-registry.tsx`: every widget definition, and the Add widget menu.
- `src/atlas/demo/`: sample data and simulations. Only the files in `DEMO_SEAMS` (`eslint.config.mjs`) may import from here.
- `e2e/live.spec.ts` and `e2e/live/mock-api.mjs`: the live-mode tests and their mock API.
- `KG-Report-BE/app/`:
  - `api/`: the routes.
  - `plan.py`: pages from templates.
  - `builders.py`: the content of each widget type.
  - `verifier.py`: the number check.
  - `config/page-templates.json`: the page templates.
