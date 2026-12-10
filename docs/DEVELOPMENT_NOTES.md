# Development notes for the report and viva

Use this as a factual starting point; personalize it with what each team member actually did.

## Work completed in this package

- Reviewed the supplied semester presentation, report template, and evaluation sheet.
- Kept the current investigation UI while separating the HTML, CSS, and browser JavaScript into `frontend/`.
- Added a Python standard-library HTTP server, JSON API, SQLite schema, and runtime database.
- Kept the browser's explainable heuristic analysis and added server persistence without claiming that the heuristics are a trained AI model.
- Added API tests and an academic requirement checklist.

## Representative prompts from the actual refinement

These paraphrase the user’s project instructions in this conversation; replace or supplement them with prompts each student personally used.

1. “Keep the existing interface, allow only one evidence source per check, and make the report explain why the evidence is suspicious and what to do next.”
2. “Order the pages as Dashboard, Investigate, Investigation Report, Threat Intelligence, Incident Response, and Safety Resources; keep Safety Resources and remove Integrations & Architecture from the navigation.”
3. “Separate the website code and provide a runnable frontend, backend, and database; compare the project against the supplied course files.”

## Refinement and debugging evidence

- The UI was refined from the source's single-file presentation into separate frontend assets and a local persistence API.
- An initial backend test run exposed open SQLite connections that prevented temporary database cleanup on Windows. Connections now close explicitly; the subsequent eight API tests passed.
- No public deployment, external AI service, public GitHub repository, or team/student profile links were configured in this package.

## Report items that require the team

Add actual names/SRNs, responsibilities, evidence of each person's work, final prompts, screenshots, live demo link, public repository, individual LinkedIn posts, personal portfolio URLs, and viva/pitch details. Do not claim this package was deployed publicly or that students completed work they did not do.
