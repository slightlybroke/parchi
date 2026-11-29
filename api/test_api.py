import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from .main import create_app
from .storage import Storage


HEADERS = {"X-Parchi-Demo": "workspace"}


class ApiTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.storage = Storage(self.temp.name)
        self.app = create_app(self.storage)

    def client(self, actor):
        client = TestClient(self.app, headers=HEADERS)
        self.addCleanup(client.close)
        response = client.post("/demo/session", json={"actor": actor})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn("HttpOnly", response.headers["set-cookie"])
        return client

    def test_startup_seed_and_restart(self):
        with TestClient(self.app) as app:
            self.assertEqual(app.get("/health").json(), {"status": "ok", "mode": "synthetic-demo"})
            anika = self.client("anika")
            snapshot = anika.get("/workspace").json()
            self.assertEqual(snapshot["actor"], "anika")
            self.assertEqual(snapshot["family"]["anika"]["name"], "Shubham")
            self.assertEqual(snapshot["family"]["anika"]["fullName"], "Shubham")
            self.assertEqual(snapshot["family"]["anika"]["initials"], "S")
            self.assertEqual(snapshot["family"]["rohan"]["name"], "Rohan")
            self.assertEqual(anika.post("/patients/papa/samples/rx-27", json={}).status_code, 200)
        with TestClient(create_app(self.storage)):
            with self.storage.connection() as db:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM applied_seeds").fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM documents").fetchone()[0], 5)
                self.assertEqual(db.execute("PRAGMA foreign_keys").fetchone()[0], 1)
            self.assertEqual(anika.get("/documents/rx-27").status_code, 200)
            self.assertTrue(Path(self.temp.name, "originals", "rx-27.original").is_file())

    def test_sessions_and_untrusted_actor(self):
        with TestClient(self.app) as anonymous:
            a, b = self.client("anika"), self.client("rohan")
            self.assertNotEqual(a.cookies["parchi_demo"], b.cookies["parchi_demo"])
            self.assertEqual(a.get("/session").json()["actor"], "anika")
            self.assertEqual(b.get("/session?actor=anika", headers={"x-actor": "anika"}).json()["actor"], "rohan")
            self.assertEqual(anonymous.get("/documents/rx-24").status_code, 401)
            self.assertEqual(anonymous.post("/demo/session", json={"actor": "papa"}).status_code, 403)
            self.assertEqual(b.post("/demo/session", json={"actor": "mummy"}).status_code, 422)

    def test_direct_records_consent_and_revocation(self):
        with TestClient(self.app):
            papa, anika, rohan = (self.client(actor) for actor in ("papa", "anika", "rohan"))
            self.assertEqual(papa.get("/documents/rx-24").status_code, 200)
            self.assertEqual(anika.get("/documents/mummy-16").status_code, 200)
            self.assertEqual(papa.get("/documents/mummy-16").status_code, 404)
            self.assertEqual(rohan.get("/patients/papa/documents").json(), [])
            self.assertEqual(rohan.get("/patients/papa/timeline").json()["records"], [])
            restricted = rohan.get("/documents/rx-24/file")
            self.assertEqual(restricted.status_code, 404)
            self.assertEqual(restricted.json(), rohan.get("/documents/missing/file").json())
            self.assertEqual(rohan.get("/originals/rx-24.txt").status_code, 404)
            grant = {"recipient": "rohan", "kind": "Prescription"}
            url = "/patients/papa/consents"
            self.assertEqual(rohan.post(url, json=grant).status_code, 403)
            self.assertEqual(papa.post(url, json=grant).status_code, 200)
            self.assertIn("Medicine A", rohan.get("/documents/rx-24/file").text)
            self.assertEqual(rohan.get("/documents/lab-18").status_code, 404)
            self.assertEqual(rohan.get("/documents/mummy-16/file").status_code, 404)
            ask = {"patientId": "papa", "question": "पापा की BP की दवा"}
            self.assertEqual(rohan.post("/ask", json=ask).json()["type"], "prescription")
            self.assertEqual(papa.post(url, json={**grant, "revoke": True}).status_code, 200)
            self.assertEqual(rohan.get("/documents/rx-24/file").status_code, 404)
            self.assertEqual(rohan.post("/ask", json=ask).json(), {"type": "restricted"})
            self.assertEqual(rohan.get("/workspace").json()["documents"], [])

    def test_review_and_discrepancy(self):
        with TestClient(self.app):
            anika, rohan = self.client("anika"), self.client("rohan")
            form = {"date": "2026-11-28", "medicine": "Medicine B", "condition": "BP",
                    "action": "Unclear", "confirmed": True}
            self.assertEqual(rohan.post("/patients/papa/samples/rx-28", json={}).status_code, 403)
            self.assertEqual(anika.post("/patients/papa/samples/rx-28", json={}).status_code, 200)
            url = "/documents/rx-28/review"
            self.assertEqual(rohan.post(url, json=form).status_code, 404)
            self.assertEqual(anika.post(url, json={**form, "confirmed": False}).status_code, 422)
            self.assertEqual(anika.post(url, json={**form, "action": "Change"}).status_code, 422)
            self.assertEqual(anika.post(url, json=form).status_code, 200)
            self.assertEqual(anika.post(url, json=form).status_code, 200)
            result = anika.get("/patients/papa/timeline").json()
            self.assertEqual(result["discrepancies"][0]["earlier"]["doc"]["id"], "rx-24")

    def test_care_ownership_and_source_scope(self):
        with TestClient(self.app):
            anika, rohan, papa = (self.client(actor) for actor in ("anika", "rohan", "papa"))
            form = {"patientId": "papa", "assignee": "rohan", "sourceId": "rx-24", "title": "Coordinate visit"}
            self.assertEqual(rohan.post("/tasks", json=form).status_code, 403)
            self.assertEqual(anika.post("/tasks", json={**form, "sourceId": "mummy-16"}).status_code, 404)
            self.assertEqual(anika.post("/tasks", json={**form, "creator": "papa"}).status_code, 422)
            task = anika.post("/tasks", json=form)
            self.assertEqual(task.status_code, 200, task.text)
            url = "/tasks/" + task.json()["id"]
            self.assertEqual(rohan.get(url).status_code, 404)
            self.assertEqual(anika.post(url + "/transition", json={"status": "Assigned"}).status_code, 200)
            self.assertEqual(papa.post(url + "/transition", json={"status": "Accepted"}).status_code, 409)
            self.assertNotIn("sourceId", rohan.get(url).json())
            self.assertEqual(rohan.post(url + "/transition", json={"status": "Completed"}).status_code, 409)
            self.assertEqual(rohan.post(url + "/transition", json={"status": "Accepted"}).status_code, 200)
            self.assertEqual(rohan.post(url + "/transition", json={"status": "Completed"}).status_code, 200)
            self.assertEqual(rohan.get(url).json()["history"][-1]["actor"], "rohan")
