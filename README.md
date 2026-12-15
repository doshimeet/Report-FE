# Development Data Workbench

Use the guided form to create a report outline. Use the canvas to edit the outline and generate the report.

## Run locally

Install Python 3.13 or later and Node.js 20.9 or later. Run these commands from the repository root.

| Command | Action |
| --- | --- |
| `python3 run.py` | Create the virtual environment, install dependencies, and start the frontend, API, and worker. |
| `python3 run.py up --follow` | Start the stack and show live logs. |
| `python3 run.py status` | Check which services are running. |
| `python3 run.py logs --follow` | Show live logs from all three services. |
| `python3 run.py logs api --follow` | Show live logs from one service. Use `api`, `worker`, or `web`. |
| `python3 run.py down` | Stop the stack. |

Open the URL that the launcher prints. Press Ctrl+C to exit the log view. The services run in the background.

The launcher creates `backend/.env.local` if it is missing. It uses SQLite, a local job queue, and the public Data360 endpoint. Remove the `DATA360_URL` value to use saved replies. To try the saved data, choose Kenya, 2019 to 2023, and **GDP per capita (constant 2015 US$)**.

The launcher starts at ports 3000 for the frontend and 8000 for the API. If a port is busy, it uses the next free port. Set `ATLAS_WEB_PORT` or `ATLAS_API_PORT` to change the defaults.

The launcher uses the bundled `frontend/` folder. To use a separate copy, set `ATLAS_WEB_DIR` to the folder that contains `package.json`. To download a missing frontend, set `ATLAS_WEB_REPO` to its repository URL. Set `ATLAS_WEB_BRANCH` if the branch differs from `dev`.

| Read this | For |
| --- | --- |
| [frontend/README.md](frontend/README.md) | Setup, scripts, routes, signing in, project layout, known gaps and the testing milestone |
| [frontend/DESIGN_DECISIONS.md](frontend/DESIGN_DECISIONS.md) | The interface spec: editor layout, widget placement, pages, presets, state, accessibility |

## Repository contents

| Path | What it is |
| --- | --- |
| `frontend/` | The Next.js app |
| `backend/` | The FastAPI app and worker |
