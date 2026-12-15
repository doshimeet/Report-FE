#!/usr/bin/env node
// Builds a plain-text context pack of this repository for any AI model that has no folder access.
// Run from frontend/: `npm run ai-context`. Writes two files to <repo>/ai-context/:
//   dataworkbench-context.txt      the guide, a file index, the project rules and EVERY source file in full
//   dataworkbench-context-map.txt  the guide, the file index and the rules, without the source (smaller)
// Re-run it after changes so the pack matches the code. The output folder is git-ignored.

import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const FRONTEND = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(FRONTEND, "..");
const OUT_DIR = join(ROOT, "ai-context");

// Text files worth giving a model. Lock files, images, fonts and generated files are left out.
const INCLUDE = /\.(tsx?|mjs|css|json|md)$/;
const EXCLUDE = [
  /(^|\/)package-lock\.json$/,
  /(^|\/)next-env\.d\.ts$/,
  /(^|\/)tsconfig\.tsbuildinfo$/,
  /^frontend\/public\//,
  /^ref-images\//,
  /^ai-context\//,
  /^\.claude\/launch\.json$/,
];
// Local-only docs (git-ignored) that hold the project rules. Included in full when present.
const LOCAL_DOCS = ["frontend/docs/ui/RULES.md", "frontend/docs/ui/FOUNDATIONS.md"];

const sh = (cmd) => execSync(cmd, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

const files = sh("git ls-files -co --exclude-standard")
  .split("\n")
  .filter(Boolean)
  .filter((f) => INCLUDE.test(f) && !EXCLUDE.some((re) => re.test(f)))
  .filter((f) => existsSync(join(ROOT, f)) && statSync(join(ROOT, f)).isFile())
  .sort();

const read = (f) => readFileSync(join(ROOT, f), "utf8");

// The first comment block of a file, squeezed to one or two sentences: the file's own description.
function describe(src) {
  const lines = src.split("\n").slice(0, 60);
  let block = [];
  let inBlock = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (inBlock) {
      block.push(line.replace(/\*\/$/, "").replace(/^\*\s?/, ""));
      if (line.endsWith("*/")) break;
      continue;
    }
    if (line.startsWith("/*")) {
      inBlock = !line.endsWith("*/");
      block.push(line.replace(/^\/\*+\s?/, "").replace(/\*\/$/, ""));
      if (!inBlock) break;
      continue;
    }
    if (line.startsWith("//") && !line.startsWith("///")) {
      block.push(line.replace(/^\/\/\s?/, ""));
      continue;
    }
    if (block.length && line === "") break;
    if (block.length) break;
  }
  const text = block.join(" ").replace(/\s+/g, " ").trim();
  if (!text || /^eslint|^@ts-/.test(text)) return "";
  const sentences = text.split(/(?<=[.!?])\s+/);
  let out = sentences.slice(0, 2).join(" ").trim();
  if (out.length > 240) out = out.slice(0, 237).trimEnd() + "...";
  return out;
}

function exportsOf(src) {
  const names = new Set();
  const re = /export\s+(?:default\s+)?(?:async\s+)?(function|const|let|class|type|interface|enum)\s+([A-Za-z0-9_$]+)/g;
  let m;
  while ((m = re.exec(src))) names.add(m[2]);
  if (/export\s+default\s+function\s*\(/.test(src)) names.add("default");
  return [...names];
}

const lineCount = (src) => src.split("\n").length;

const index = files.map((f) => {
  const src = read(f);
  return { f, src, lines: lineCount(src), desc: /\.(md|json)$/.test(f) ? "" : describe(src), exp: /\.tsx?$/.test(f) ? exportsOf(src) : [] };
});

function tree() {
  const dirs = new Map();
  for (const { f } of index) {
    const d = dirname(f);
    dirs.set(d, (dirs.get(d) ?? 0) + 1);
  }
  return [...dirs.entries()].map(([d, n]) => `  ${d}/  (${n} file${n === 1 ? "" : "s"})`).join("\n");
}

const RULE = "=".repeat(100);
const today = new Date().toISOString().slice(0, 10);
let commit = "";
try {
  commit = sh("git log -1 --format=%h%x20%s").trim();
} catch {}
const dirty = sh("git status --porcelain").trim() ? " (plus uncommitted changes)" : "";

const GUIDE = `DEVELOPMENT DATAWORKBENCH (Report-FE): CONTEXT PACK FOR AN AI ASSISTANT
Generated ${today} from commit ${commit}${dirty}.
Regenerate with: cd frontend && npm run ai-context

${RULE}
PART 0. HOW TO USE THIS FILE (read first)
${RULE}
You do not have folder access. This file stands in for it. Treat it like a file-system tool:

  - LIST FILES:  Part 2 is the file index: every path, its line count, a one-line purpose and its
                 exports. Part 1 explains the architecture and where each kind of change goes.
  - READ A FILE: In the full pack, every file appears in Part 4 between the markers
                     ----- BEGIN FILE: <path> (<n> lines) -----
                     ----- END FILE: <path> -----
                 Search for "BEGIN FILE: <path>". The content between the markers is the file,
                 verbatim. If you were given only the map (no Part 4), ask the user to paste the
                 files you need by path, before you edit them.
  - SEARCH:      Search this file for a symbol name, message key or rule number (for example R-23).
  - NEVER GUESS a file's contents. If the file is not in this pack, say so and ask for it.

HOW TO ANSWER WITH CHANGES (so the user can apply them without folder access):
  1. Say which files you will change and why, in a short list.
  2. For each changed file give EITHER the complete new file, under a heading with its path, OR
     exact search/replace blocks:
         FILE: frontend/src/...
         <<<<<<< SEARCH
         (exact existing lines, copied from this pack, enough to be unique)
         =======
         (new lines)
         >>>>>>> REPLACE
     For a new file, give the full file and its path. For a deleted file, say "DELETE <path>".
  3. Keep the project rules in Part 3 (strings in the catalogue, ClaimValue for data numbers,
     registry for widget kinds, import boundaries, tokens). If a change needs a value that is not a
     FOUNDATIONS token (colour, radius, size, font weight), mark it PROPOSED and say so.
  4. Name the checks to run: cd frontend && npm run lint && npm run typecheck && npm run build.
     Never claim a check passed: you cannot run it.

${RULE}
PART 1. PROJECT GUIDE
${RULE}
WHAT IT IS
  Development Data Workbench is a report-building web app (World Bank data). A user describes a report, the app
  proposes pages and widgets (charts, key figures, tables, text) on a canvas, generates content,
  and every data number shows whether it was verified against its source. Phase 1 prototype:
  data and generation are simulated in the browser unless the Development Data Workbench API is switched on.
  The backend is a separate service; this repo is the frontend only (frontend/).

STACK
  Next.js 16 (Pages Router, src/pages) + React 19 + TypeScript
  Tailwind CSS 4 (tokens in src/styles/globals.css) + shadcn/ui (Radix) in src/components/ui
  @xyflow/react (React Flow) for the canvas: imported ONLY in src/development-dataworkbench/canvas/reactflow
  Recharts for charts: imported ONLY in src/components/ui/charts and src/components/ui/chart.tsx
  Zustand for state (src/development-dataworkbench/state), lucide-react icons, MSAL (@azure/msal-*) for Entra sign-in
  Fonts: Open Sans (300/400/600/700/800) and Roboto Mono, loaded in src/pages/_document.tsx

COMMANDS (run inside frontend/)
  npm install | npm run dev (http://localhost:3000) | npm run lint | npm run typecheck | npm run build
  .env.local: NEXT_PUBLIC_API_BASE_URL, NEXT_PUBLIC_API_LIVE (all | comma list of services),
  NEXT_PUBLIC_AUTH_BYPASS=true (dev only: skip Entra), NEXT_PUBLIC_API_SCOPE.

ROUTES (src/pages, each a thin wrapper that renders a screen from src/development-dataworkbench/features)
  /          LandingScreen  (dark hero with search, animated storyboard window, value cards)
  /canvas    EditorScreen   (signed-in only) the report editor
  /reports   ReportsScreen  (signed-in only)
  /chat      ChatScreen     (signed-in only) full-screen document chat, simulated
  /redirect  MSAL popup return page (rendered outside AuthProvider)
  _app.tsx wraps pages in AuthProvider and hydrates the session and finalise stores.

SOURCE LAYOUT (frontend/src)
  pages/                 Next.js routes. Thin. No logic.
  styles/globals.css     Design tokens (@theme): colours (--navy, --navy-deep, --primary, --ink-*,
                         --line, --page, --chart-1..7), radii, fonts. Use token classes
                         (bg-navy, text-ink-heading, border-line...), never raw hex in components.
  components/ui/         shadcn components (button, sheet, toggle-group, input...) and the chart
                         wrappers (charts/*.tsx). claim-value.tsx = ClaimValue, which renders every
                         data number (Intl formatting + verified badge).
  development-dataworkbench/domain/          Pure TypeScript, NO React. Types and logic: widget.ts (WidgetModel,
                         WIDGET_KINDS, sizes), layout.ts (row packing, pages, reflowResize),
                         request.ts, outline.ts, generation.ts, evidence.ts, sample-data.ts ...
  development-dataworkbench/state/           Zustand stores: draft-store (the report: widgets/pages), view-store (zoom,
                         selection, UI only), request-store (new-report form), session-store (user;
                         MOCK_USER "Demo user" by default), chat-store, generation-store,
                         evidence-store, finalise-store, spend-store, pane-prefs (open panes).
  development-dataworkbench/services/        The ONLY place that calls fetch (http.ts). One module per API area;
                         import from "@/development-dataworkbench/services". config.ts decides which services are live;
                         serve.ts returns fixtures when a service is off.
  development-dataworkbench/live/            Wiring of the editor to the real API when every service is live
                         (mode.ts exports LIVE). backend.ts maps API data to domain models.
  development-dataworkbench/platform/        messages.ts = the message catalogue. EVERY user-facing string lives here.
  development-dataworkbench/registries/      widget-registry.tsx (one entry per widget kind: label, icon, body
                         component, data editor), page-template-registry, proposal-registry.
  development-dataworkbench/canvas/          Canvas adapter. reactflow/ReactFlowCanvas.tsx renders widgets and page
                         sheets as React Flow nodes; ResizeHandle, CanvasControls, canvas.module.css.
  development-dataworkbench/features/        Screens and their parts, one folder per feature:
    editor/              EditorScreen (layout: ChatSidebar | canvas | ReportPanel), its single hook
                         use-editor-screen.tsx (all editor state and intents), EditorHeader (layout
                         mode pills), EditorSubBar (chat toggle, orientation, panel toggle),
                         ReportPanel (tabs Outline | Add | Properties), OutlinePanel, WidgetPalette,
                         PropertiesPanel, NewReportSheet/RequestForm, GeneratePanel, PrintReport...
    chat/                ChatSidebar (left, 20%, minimise, full view), ChatThread, ChatPanel, ChatScreen
    widgets/             One body per kind: bar, line/area, pie, scatter, stat, table, text, and
                         data-editor.tsx (edit category data).
    widget-shell/        WidgetShell (card frame: title, actions, states), state/proposal bodies.
    landing/             LandingScreen, LandingHero (+ hero/ storyboard: scenes, player, map),
                         HeroFocalCard (dark band), HeroSearch, HeroGlance, ValueStatements, EditorBand.
    auth/                AuthProvider (MSAL), SessionBridge, AccessGate/AccessScreen, UserAvatar.
    shell/               AppBar (navy-deep top bar), AppFooter, NavLinks, TopTabs.
    evidence/            EvidencePanel (what a verified badge means, sources), format.ts.
    reports/             ReportsScreen.

DATA FLOW IN THE EDITOR
  EditorScreen calls useEditorScreen() once. The hook reads the stores (draft, view, request,
  generation...) and returns data + intent callbacks. Child components are presentational: props
  in, callbacks out (rule R-27). Layout modes: "freeform" (free positions), "single" and "multi"
  (page reports: widgets packed into rows on page sheets; sizes full/half/third or exact widths).
  Resizing goes through domain/layout.ts reflowResize so neighbours in a row share the width.

RECIPES (where a typical change goes)
  New UI text ............ add a key in development-dataworkbench/platform/messages.ts, read it as messages.<area>.<key>
  New widget kind ........ domain/widget.ts (WIDGET_KINDS + content type) -> a body in
                           features/widgets/ -> a chart wrapper in components/ui/charts if it needs
                           Recharts -> one entry in registries/widget-registry.tsx -> messages.kinds
  New colour/radius ...... a token in styles/globals.css (mark PROPOSED), then use its class
  New screen/route ....... features/<name>/<Name>Screen.tsx + a thin src/pages/<route>.tsx
  New API call ........... development-dataworkbench/services/<area>.ts (types in services/types.ts), never fetch elsewhere
  Editor behaviour ....... state/intent in features/editor/use-editor-screen.tsx, pure logic in domain/
  Landing look ........... features/landing/* and hero/hero.module.css

STYLE (current look)
  Compact layout with large shapes: dark navy bands (--navy #002244, --navy-deep #00152b, cards on
  --navy-2 #0a2d52), 800-weight display headings with tight tracking and one accent word in
  --accent-blue #009FDA, uppercase blue eyebrow labels, pill buttons/search/segment controls
  (selected = filled navy), cards at 22px radius, controls 12px. Light page background --page.
`;

function indexText() {
  const rows = index.map(({ f, lines, desc, exp }) => {
    let s = `${f}  [${lines} lines]`;
    if (desc) s += `\n    ${desc}`;
    if (exp.length) s += `\n    exports: ${exp.slice(0, 14).join(", ")}${exp.length > 14 ? ", ..." : ""}`;
    return s;
  });
  return `${RULE}\nPART 2. FILE INDEX (${index.length} files)\n${RULE}\nFolders:\n${tree()}\n\nFiles:\n${rows.join("\n")}\n`;
}

function rulesText() {
  const parts = [`${RULE}\nPART 3. PROJECT RULES AND DESIGN TOKENS\n${RULE}`];
  for (const doc of LOCAL_DOCS) {
    const p = join(ROOT, doc);
    if (existsSync(p)) parts.push(`----- BEGIN FILE: ${doc} -----\n${readFileSync(p, "utf8").trimEnd()}\n----- END FILE: ${doc} -----`);
    else parts.push(`(${doc} not found on this machine; the rules summary in Part 1 applies.)`);
  }
  return parts.join("\n\n") + "\n";
}

function sourceText() {
  const blocks = index.map(({ f, src, lines }) => `----- BEGIN FILE: ${f} (${lines} lines) -----\n${src.trimEnd()}\n----- END FILE: ${f} -----`);
  return `${RULE}\nPART 4. SOURCE FILES (verbatim)\n${RULE}\n\n${blocks.join("\n\n")}\n`;
}

mkdirSync(OUT_DIR, { recursive: true });
const map = [GUIDE, indexText(), rulesText()].join("\n");
const full = [map, sourceText()].join("\n");
const mapFile = join(OUT_DIR, "dataworkbench-context-map.txt");
const fullFile = join(OUT_DIR, "dataworkbench-context.txt");
writeFileSync(mapFile, map);
writeFileSync(fullFile, full);
const kb = (s) => `${Math.round(Buffer.byteLength(s) / 1024)} KB, about ${Math.round(Buffer.byteLength(s) / 4 / 1000)}k tokens`;
console.log(`${relative(ROOT, fullFile)}: ${kb(full)}`);
console.log(`${relative(ROOT, mapFile)}: ${kb(map)}`);
