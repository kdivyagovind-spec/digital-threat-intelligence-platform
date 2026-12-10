# Automated test results

Command run from the project folder: `python -m unittest discover -s tests -v`

Result: **8 tests passed** against the local HTTP API using temporary SQLite databases. The packaged runtime database was not altered by the tests.

| Test | Expected | Actual | Status |
|---|---|---|---|
| Health endpoint | Reports local mode and SQLite | Returned `ok: true`, storage `SQLite` | PASS |
| Save/read round trip | A saved investigation returns unchanged | Case payload and ID matched | PASS |
| Empty case list | Clears saved cases | Returned zero; next list was empty | PASS |
| Invalid JSON | Rejects malformed request | HTTP 400 | PASS |
| Missing case ID | Rejects incomplete case | HTTP 400 | PASS |
| Duplicate IDs | Rejects duplicate IDs | HTTP 400 | PASS |
| Unknown case lookup | Returns not found | HTTP 404 | PASS |
| Static frontend | Server serves separated page and assets | Root returned HTML linking `/app.css` and `/app.js` | PASS |

These automated checks cover the backend, database persistence, API validation, and static file serving. Before the course submission, also perform and record manual UI checks for each source type, report reasoning, incident guidance, QR support in the presentation browser, and the final demo on the computer you will present from. Do not report those manual checks as passed until the team has performed them.
