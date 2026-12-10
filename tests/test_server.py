import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from backend.server import create_server


class InvestigationApiTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        root = Path(__file__).resolve().parents[1]
        self.server = create_server(port=0, db_path=Path(self.temp.name) / "test.sqlite3", frontend_root=root / "frontend")
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.base = f"http://127.0.0.1:{self.server.server_port}"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        self.temp.cleanup()

    def request(self, path, method="GET", value=None, raw=None):
        data = raw if raw is not None else (json.dumps(value).encode("utf-8") if value is not None else None)
        req = Request(self.base + path, data=data, method=method, headers={"Content-Type": "application/json"})
        try:
            return urlopen(req)
        except HTTPError as error:
            error.close()
            raise

    def test_health_reports_sqlite_local_mode(self):
        with self.request("/api/health") as response:
            value = json.loads(response.read())
        self.assertEqual(value["storage"], "SQLite")
        self.assertTrue(value["ok"])

    def test_save_and_read_case_round_trip(self):
        case = {"id": "DTI-TEST-1", "createdAt": "2026-12-10T10:00:00Z", "classification": "Suspicious", "kind": "Message", "content": "synthetic"}
        with self.request("/api/investigations", "PUT", {"cases": [case]}) as response:
            self.assertEqual(json.loads(response.read())["saved"], 1)
        with self.request("/api/investigations") as response:
            loaded = json.loads(response.read())["cases"]
        self.assertEqual(loaded, [case])
        with self.request("/api/investigations/DTI-TEST-1") as response:
            self.assertEqual(json.loads(response.read())["case"]["id"], case["id"])

    def test_empty_array_clears_cases(self):
        self.request("/api/investigations", "PUT", {"cases": [{"id": "DTI-TEST-2"}]}).close()
        with self.request("/api/investigations", "PUT", {"cases": []}) as response:
            self.assertEqual(json.loads(response.read())["saved"], 0)
        with self.request("/api/investigations") as response:
            self.assertEqual(json.loads(response.read())["cases"], [])

    def test_invalid_json_is_rejected(self):
        with self.assertRaises(HTTPError) as error:
            self.request("/api/investigations", "PUT", raw=b"{")
        self.assertEqual(error.exception.code, 400)

    def test_case_without_id_is_rejected(self):
        with self.assertRaises(HTTPError) as error:
            self.request("/api/investigations", "PUT", {"cases": [{"classification": "Suspicious"}]})
        self.assertEqual(error.exception.code, 400)

    def test_duplicate_case_ids_are_rejected(self):
        with self.assertRaises(HTTPError) as error:
            self.request("/api/investigations", "PUT", {"cases": [{"id": "same"}, {"id": "same"}]})
        self.assertEqual(error.exception.code, 400)

    def test_unknown_case_returns_404(self):
        with self.assertRaises(HTTPError) as error:
            self.request("/api/investigations/missing")
        self.assertEqual(error.exception.code, 404)

    def test_frontend_is_served_by_backend(self):
        with self.request("/") as response:
            page = response.read().decode("utf-8")
        self.assertIn('href="/app.css"', page)
        self.assertIn('src="/app.js"', page)


if __name__ == "__main__":
    unittest.main()
