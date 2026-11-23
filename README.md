# Atlas Studio frontend

The report-building interface for Atlas Studio: a single canvas where a user requests a
report, arranges widgets on pages, generates the content and prints it to PDF.

**Status:** Phase 1 prototype.

## Where things are

The application lives in the [`frontend/`](frontend/) folder. It is a self-contained Next.js
app with its own `package.json`, so install and run it from inside that folder.

```bash
cd frontend
npm install
npm run dev
```

Then open <http://localhost:3000>.

| Read this | For |
| --- | --- |
| [frontend/README.md](frontend/README.md) | Setup, scripts, routes, signing in, project layout, known gaps and the testing milestone |
| [frontend/DESIGN_DECISIONS.md](frontend/DESIGN_DECISIONS.md) | The interface spec: editor layout, widget placement, pages, presets, state, accessibility |

## Repository contents

| Path | What it is |
| --- | --- |
| `frontend/` | The application |
| `.claude/` | Agent configuration for this project |
