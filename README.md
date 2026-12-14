# Development DataWorkBench frontend

The report-building interface for Development DataWorkBench: a single canvas where a user requests a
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

### Run it against the shared Development DataWorkBench API (one command)

To use the front end with a back end that someone else runs and shares (no back end on your computer), use `run.py`. It needs
Python 3.9+ and Node.js 20.9+ and nothing else.

```bash
python3 run.py          # first run: makes .env and stops
# open .env and set ATLAS_API_TOKEN=<the token the person who runs the back end sent you>
python3 run.py          # checks the API and the token, installs packages, starts the app
```

Open the link it prints (`http://localhost:3000`, or the next free port) and click the sign-in button. Ctrl+C stops it.
`ATLAS_API_URL` in `.env` is already the shared API's address; change it only if you are told to. `.env` is not in git: keep the
token to yourself. The details, and the same thing by hand, are in [frontend/README.md](frontend/README.md#connecting-to-the-api).

| Read this | For |
| --- | --- |
| [frontend/README.md](frontend/README.md) | Setup, scripts, routes, signing in, project layout, known gaps and the testing milestone |
| [frontend/DESIGN_DECISIONS.md](frontend/DESIGN_DECISIONS.md) | The interface spec: editor layout, widget placement, pages, presets, state, accessibility |

## Repository contents

| Path | What it is |
| --- | --- |
| `frontend/` | The application |
| `run.py`, `.env.example` | Runs the application against a shared API with one command (see above) |
