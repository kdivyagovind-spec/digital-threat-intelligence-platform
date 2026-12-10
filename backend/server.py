"""Local-only web server and SQLite API for the DTI classroom demonstration."""
from __future__ import annotations
import json
import os
import sqlite3
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

PROJECT_ROOT = Path(__file__).resolve().parent.parent
FRONTEND_DIR = PROJECT_ROOT / "frontend"
SCHEMA_FILE = PROJECT_ROOT / "database" / "schema.sql"
DEFAULT_DB = PROJECT_ROOT / "data" / "investigations.sqlite3"
MAX_REQUEST_BYTES = 15 * 1024 * 1024
MAX_CASES = 60


def initialize_database(db_path: Path) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(db_path)
    try:
        connection.executescript(SCHEMA_FILE.read_text(encoding="utf-8"))
        connection.commit()
    finally:
        connection.close()


def read_cases(db_path: Path) -> list[dict]:
    connection = sqlite3.connect(db_path)
    try:
        rows = connection.execute(
            "SELECT payload_json FROM investigations ORDER BY created_at DESC, rowid DESC"
        ).fetchall()
    finally:
        connection.close()
    return [json.loads(row[0]) for row in rows]


class AppHandler(SimpleHTTPRequestHandler):
    database_path = DEFAULT_DB
    frontend_root = FRONTEND_DIR
    server_version = "DTI-Local/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(self.frontend_root), **kwargs)

    def log_message(self, fmt, *args):
        print(f"[{self.log_date_time_string()}] {self.address_string()} {fmt % args}")

    def send_json(self, status: int, value: dict) -> None:
        payload = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None, (400, "Invalid Content-Length")
        if length <= 0:
            return None, (400, "Request body is required")
        if length > MAX_REQUEST_BYTES:
            return None, (413, "Request body exceeds the local demo limit")
        try:
            return json.loads(self.rfile.read(length).decode("utf-8")), None
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None, (400, "Body must be valid UTF-8 JSON")

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/api/health":
            self.send_json(200, {"ok": True, "storage": "SQLite", "mode": "local demo"})
            return
        if path == "/api/investigations":
            self.send_json(200, {"cases": read_cases(self.database_path)})
            return
        prefix = "/api/investigations/"
        if path.startswith(prefix):
            case_id = unquote(path[len(prefix):])
            for case in read_cases(self.database_path):
                if str(case.get("id", "")) == case_id:
                    self.send_json(200, {"case": case})
                    return
            self.send_json(404, {"error": "Investigation not found"})
            return
        if path == "/":
            self.path = "/index.html"
        super().do_GET()

    def do_PUT(self):
        if urlsplit(self.path).path != "/api/investigations":
            self.send_json(404, {"error": "Endpoint not found"})
            return
        value, error = self.read_json()
        if error:
            self.send_json(error[0], {"error": error[1]})
            return
        cases = value.get("cases") if isinstance(value, dict) else None
        if not isinstance(cases, list):
            self.send_json(400, {"error": "Expected a JSON object with a cases array"})
            return
        if len(cases) > MAX_CASES:
            self.send_json(400, {"error": f"At most {MAX_CASES} saved cases are supported"})
            return
        if any(not isinstance(case, dict) or not case.get("id") for case in cases):
            self.send_json(400, {"error": "Every case must be an object with an id"})
            return
        ids = [str(case["id"]) for case in cases]
        if len(set(ids)) != len(ids):
            self.send_json(400, {"error": "Case ids must be unique"})
            return
        try:
            connection = sqlite3.connect(self.database_path)
            try:
                connection.execute("BEGIN")
                connection.execute("DELETE FROM investigations")
                connection.executemany(
                    "INSERT INTO investigations(id, created_at, classification, kind, payload_json) VALUES(?,?,?,?,?)",
                    [(str(case["id"]), str(case.get("createdAt", "")), str(case.get("classification", "Unverified")), str(case.get("kind", "Message")), json.dumps(case, ensure_ascii=False)) for case in cases],
                )
                connection.commit()
            finally:
                connection.close()
        except sqlite3.Error as exc:
            self.send_json(500, {"error": "Database write failed", "detail": str(exc)})
            return
        self.send_json(200, {"ok": True, "saved": len(cases)})

    def do_DELETE(self):
        if urlsplit(self.path).path != "/api/investigations":
            self.send_json(404, {"error": "Endpoint not found"})
            return
        connection = sqlite3.connect(self.database_path)
        try:
            connection.execute("DELETE FROM investigations")
            connection.commit()
        finally:
            connection.close()
        self.send_json(200, {"ok": True, "saved": 0})


def create_server(host: str = "127.0.0.1", port: int = 8000, db_path: Path | None = None, frontend_root: Path | None = None):
    database = Path(db_path or os.environ.get("DTI_DB_PATH", DEFAULT_DB))
    initialize_database(database)
    handler = type("ConfiguredAppHandler", (AppHandler,), {
        "database_path": database,
        "frontend_root": Path(frontend_root or FRONTEND_DIR),
    })
    return ThreadingHTTPServer((host, port), handler)


def main():
    port = int(os.environ.get("DTI_PORT", "8000"))
    server = create_server(port=port)
    print(f"Digital Threat Intelligence demo: http://127.0.0.1:{port}")
    print(f"SQLite database: {Path(os.environ.get('DTI_DB_PATH', DEFAULT_DB)).resolve()}")
    print("Press Ctrl+C to stop the local server.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\\nStopping local demo server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
