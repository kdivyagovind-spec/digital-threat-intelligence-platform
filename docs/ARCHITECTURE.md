# System architecture

```mermaid
flowchart LR
  Person[Student / demonstrator] -->|message, link, email, QR, file, payment evidence| UI[Frontend: HTML, CSS, JavaScript]
  UI -->|local pattern checks and indicator extraction| Rules[Explainable heuristic rules]
  Rules -->|classification, evidence, report, next steps| UI
  UI -->|GET / PUT investigations JSON| API[Python standard-library HTTP server]
  API -->|read / write| DB[(SQLite: investigations)]
  API -->|serves index.html, app.css, app.js| UI
```

## Request flow

1. A person selects one evidence type and submits its text or file.
2. The browser applies local rules, extracts supported indicators, and displays an explainable result. Links are not followed.
3. The browser sends the saved case collection to the local API.
4. Python stores case records as JSON payloads in SQLite and returns them to the browser on the next load.
5. Dashboard, report, and threat-indicator views use the stored case collection.

## Boundaries

- The current analysis is a transparent pattern/rule algorithm; no trained ML model is included.
- No external reputation service or generative AI endpoint is queried.
- The server binds to `127.0.0.1`; no login, remote hosting, or multi-user authorization is configured.
- Text files can be read locally for the check; other files are metadata-only. Files are not executed or uploaded.
