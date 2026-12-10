# Digital Threat Intelligence & Human Protection Platform

A local classroom demo for investigating suspicious messages, links, emails, QR content, files, and payment requests. The UI keeps the supplied design and stores saved investigations through a small Python API in SQLite.

## Run it on Windows

1. Install Python 3.10 or newer.
2. Open this folder in File Explorer.
3. Double-click `run.bat`.
4. Open `http://127.0.0.1:8000` in a browser.
5. Stop the server with Ctrl+C in the terminal window.

No npm packages or third-party Python packages are required. The server binds to localhost for a single-computer demonstration; it is not a public deployment.

## Deploy the frontend on Vercel

This project’s Python API and SQLite database are for local classroom use. To publish the interactive frontend on Vercel, import this GitHub repository and set the Vercel **Root Directory** to `frontend`. Leave the framework preset as **Other**, with no build command and no output directory. The hosted version runs its checks in the browser and saves cases in that visitor’s browser storage. Cases are not shared with other visitors and are not saved in the project SQLite database. The local `run.bat` workflow continues to use Python and SQLite.

## Project layout

- `frontend/` — page structure, styles, browser interactions, synthetic demo file.
- `backend/server.py` — local HTTP server and JSON API.
- `database/schema.sql` — SQLite table and indexes.
- `data/investigations.sqlite3` — created automatically when the app starts; ignored by Git.
- `tests/` — API and database tests.
- `docs/PROJECT_REQUIREMENTS.md` — check against the supplied report template, exam rubric, and presentation outline.

## How it works

The browser extracts indicators and applies explainable text-pattern rules to submitted evidence. The app presents matched reasons, confidence labels, and practical next steps. The browser sends saved case records to the local API; Python writes them to `data/investigations.sqlite3`. Browser localStorage remains as a recovery backup and can be migrated into an empty database on first run.

The current detection is a transparent heuristic algorithm. It is **not a trained machine-learning model**, does not query a live threat feed, does not follow links, and does not verify sender/domain ownership. Do not present its classifications as confirmed threat verdicts. `.test` domains and sample notices are synthetic.

## API routes

- `GET /api/health` — local server and storage status.
- `GET /api/investigations` — list saved cases.
- `GET /api/investigations/{id}` — get one saved case.
- `PUT /api/investigations` — replace the saved-case collection (maximum 60).
- `DELETE /api/investigations` — clear saved cases.

## Run the checks

From this folder, run:

```powershell
python -m unittest discover -s tests -v
```

The tests use temporary SQLite files and do not change the demo database.

## Data and safety

For the local version, data stays on the computer running the server unless someone deliberately exposes the server or shares the database. The Vercel frontend stores cases in browser storage on each visitor’s device. There is no login or multi-user access control in this classroom build. Do not put real passwords, OTPs, full payment card numbers, or government ID numbers into demo cases. Do not upload private evidence to a public server.
