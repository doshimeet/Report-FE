# Development DataWorkBench: front end

The web app of Development DataWorkBench: you pick economies and indicators from World Bank [Data360](https://data360.worldbank.org/), and it builds a report with charts, key figures, tables and text, with the evidence for every number.

It is a [Next.js](https://nextjs.org/) app (React, TypeScript) in the `frontend/` folder. The data comes from the back end API, which is a separate project: [KG-Report-BE](https://github.com/doshimeet/KG-Report-BE).

## Contents

- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Run it with your own back end](#run-it-with-your-own-back-end)
- [Settings](#settings)
- [Commands](#commands)
- [Tests](#tests)
- [Troubleshooting](#troubleshooting)

## Requirements

- Python 3.9 or later (only to run `run.py`; it needs nothing installed)
- Node.js 20.9 or later

## Quick start

This runs the front end against a back end that someone else runs for you and shares through a web address. You need two things from the person who runs the back end: the **token** and, if it is not the default, the **API address**.

```
git clone -b dev https://github.com/doshimeet/Report-FE.git
cd Report-FE
python3 run.py
```

The first time, `run.py` makes a file called `.env` in this folder and stops. Open `.env`, put the token in it, and save:

```
ATLAS_API_TOKEN=<the token you were sent>
```

Then run it again:

```
python3 run.py
```

It installs the packages the first time (a minute or two), checks that the API answers and accepts the token, starts the app, and prints a link. Open it and press Sign in. Ctrl+C stops it.

The token never reaches the browser. The app has a small server route of its own that adds the token and forwards each call to the API.

## Run it with your own back end

To run the API on your own computer, use the back end's `run.py`. It starts the API, the worker and this front end together. Put the two projects side by side in one folder and follow the Quick start in the [back end README](https://github.com/doshimeet/KG-Report-BE#quick-start).

## Settings

All of these are in `.env`, which is never committed. They can also be set as environment variables, which win over `.env`.

| Setting | What it does |
|---|---|
| `ATLAS_API_TOKEN` | The token for the API. Required |
| `ATLAS_API_URL` | The address of the API, with or without `/api/v1` at the end. Already set; change it only if you are told to |
| `ATLAS_WEB_PORT` | The port of the app (default 3000). A busy port is skipped for the next free one |

## Commands

Run these in the `frontend/` folder, after `npm ci` (or `npm install`):

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app in development mode |
| `npm run build` | Builds the app for production |
| `npm start` | Runs the production build |
| `npm run lint` | Checks the code style |
| `npm run typecheck` | Checks the TypeScript types |
| `npm run test:e2e` | Runs the browser tests (Playwright) |

## Tests

```
cd frontend
npm run typecheck
npm run lint
npm run test:e2e
```

`npm run test:e2e:live` runs the browser tests against a real API.

## Troubleshooting

| What you see | What to do |
|---|---|
| "Update the .env file with the token" | Open `.env`, set `ATLAS_API_TOKEN`, save, and run `run.py` again |
| "The API refused the token (401)" | The token is wrong or has changed. Ask for the current one and put it in `.env` |
| "The API does not answer" | A shared web address can change each time it is restarted. Ask the person who runs the back end for the current `ATLAS_API_URL` |
| "Node.js ... is too old" | Install Node.js 20.9 or later from https://nodejs.org |
| `npm ci` fails | Behind a company proxy set `HTTPS_PROXY`; for a company certificate set `NODE_EXTRA_CA_CERTS` |
