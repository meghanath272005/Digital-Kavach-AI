import concurrent.futures
import http.client
import tempfile
import unittest
from pathlib import Path

from .helpers import LiveServer


class FastAPIIntegrationTests(unittest.TestCase):
    def test_openapi_and_cors_allowlist(self):
        server = LiveServer(cors_origins=["https://demo.example"])
        self.addCleanup(server.close)
        status, contract, _ = server.json("GET", "/api/openapi.json")
        self.assertEqual(status, 200)
        request = contract["paths"]["/api/scam/check"]["post"]["requestBody"]
        self.assertEqual(request["content"]["application/json"]["schema"]["title"], "ScamInput")
        status, headers, _ = server.request("OPTIONS", "/api/scam/check", headers={
            "Origin": "https://demo.example", "Access-Control-Request-Method": "POST",
        })
        self.assertEqual(status, 200)
        self.assertEqual(headers["access-control-allow-origin"], "https://demo.example")
        self.assertEqual(headers["x-content-type-options"], "nosniff")
        self.assertEqual(server.request("POST", "/api/does-not-exist")[0], 404)

    def test_chunked_body_limit_and_strict_fields(self):
        server = LiveServer()
        self.addCleanup(server.close)
        connection = http.client.HTTPConnection(server.base.removeprefix("http://"), timeout=10)
        try:
            connection.request("POST", "/api/scam/check", iter([b"a" * 40000, b"b" * 40000]),
                               {"Content-Type": "application/json"}, encode_chunked=True)
            self.assertEqual(connection.getresponse().status, 413)
        finally:
            connection.close()
        status, response, _ = server.json("POST", "/api/scam/check", {"message": {"text": "fake"}})
        self.assertEqual(status, 422)
        self.assertIn("message", response["error"]["fields"])

    def test_sqlite_survives_restart_and_keeps_only_counters_for_checks(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "demo.sqlite3"
            first = LiveServer(db_path=path)
            try:
                _, ident, _ = first.json("POST", "/api/identity/start", {"consent": True})
                url = f"/api/identity/{ident['id']}/accounts"
                account = {"platform": "Instagram", "category": "personal", "handle": "fictional-account"}
                self.assertEqual(first.json("POST", url, account)[0], 201)
                self.assertEqual(first.json("POST", "/api/scam/check", {"message": "SCAM_ONLY_6919 safety alert"})[0], 200)
                self.assertEqual(first.json("POST", "/api/profile/check", {"username": "PROFILE_ONLY_6919"})[0], 200)
                status, report, _ = first.json("POST", "/api/reports", {
                    "username": "fictional-report", "platform": "X", "report_type": "Other",
                    "description": "Demo case for testing persistent local report status.",
                })
                self.assertEqual(status, 201)
                report_url = f"/api/reports/{report['reference_id']}"
                self.assertEqual(first.json("POST", report_url + "/simulate-next")[0], 200)
            finally:
                first.close()
            second = LiveServer(db_path=path)
            try:
                self.assertEqual(second.json("GET", url)[1]["accounts"][0]["handle"], account["handle"])
                self.assertEqual(second.json("GET", report_url)[1]["status"], "Under Review")
                self.assertEqual(second.json("GET", "/api/dashboard/stats")[1]["checks_run"],
                                 {"scam_messages": 1, "profiles": 1, "images": 0})
                raw_db = path.read_bytes()
                self.assertNotIn(b"SCAM_ONLY_6919", raw_db)
                self.assertNotIn(b"PROFILE_ONLY_6919", raw_db)
            finally:
                second.close()

    def test_concurrent_simulation_records_each_step_once(self):
        server = LiveServer()
        self.addCleanup(server.close)
        _, report, _ = server.json("POST", "/api/reports", {
            "username": "fictional", "platform": "X", "report_type": "Other",
            "description": "Fictional report to verify concurrent status changes.",
        })
        url = f"/api/reports/{report['reference_id']}"
        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
            results = list(pool.map(lambda _: server.json("POST", url + "/simulate-next"), range(3)))
        self.assertEqual([status for status, _, _ in results], [200, 200, 200])
        self.assertEqual({data["status"] for _, data, _ in results},
                         {"Under Review", "Additional Information Required", "Resolved"})
        self.assertEqual(server.db.one("SELECT COUNT(*) FROM report_status_history")[0], 4)
