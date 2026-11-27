import tempfile
import unittest

from fastapi.testclient import TestClient

from .main import create_app
from .storage import Storage

HEADERS = {"X-Parchi-Demo": "workspace"}


class AskTest(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.app = create_app(Storage(directory))
        self.enterContext(TestClient(self.app))
        self.anika, self.rohan, self.papa = (self.actor(actor) for actor in ("anika", "rohan", "papa"))

    def actor(self, actor):
        client = TestClient(self.app, headers=HEADERS)
        self.addCleanup(client.close)
        self.assertEqual(client.post("/demo/session", json={"actor": actor}).status_code, 200)
        return client

    def ask(self, client, text, patient="papa"):
        response = client.post("/ask", json={"patientId": patient, "question": text})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["cache-control"], "private, no-store")
        return response.json()

    def consent(self, revoke=False):
        response = self.papa.post("/patients/papa/consents", json={
            "recipient": "rohan", "kind": "Prescription", "revoke": revoke,
        })
        self.assertEqual(response.status_code, 200)

    def add_sample(self, doc_id, day, medicine, action):
        self.assertEqual(self.anika.post(f"/patients/papa/samples/{doc_id}", json={}).status_code, 200)
        self.assertEqual(self.anika.post(f"/documents/{doc_id}/review", json={
            "confirmed": True, "date": day, "medicine": medicine, "condition": "BP", "action": action,
        }).status_code, 200)

    def test_language_and_actor_relative_aliases(self):
        for phrase in ("Find my father's latest prescription", "Papa ki latest BP wali parchi dikhao",
                       "पापा की बीपी वाली पर्ची दिखाओ", "Papa ki BP ki dawai"):
            with self.subTest(phrase=phrase):
                self.assertEqual(self.ask(self.anika, phrase)["record"]["doc"]["id"], "rx-24")
        self.assertEqual(self.ask(self.papa, "Papa ki parchi")["type"], "clarify")
        self.assertEqual(self.ask(self.papa, "meri parchi")["record"]["doc"]["id"], "rx-24")
        self.assertEqual(self.ask(self.rohan, "Papa ki parchi"), {"type": "restricted"})
        self.consent()
        self.assertEqual(self.ask(self.rohan, "my father's prescription")["record"]["doc"]["id"], "rx-24")

    def test_multiple_people_aliases_and_unsupported_queries(self):
        self.assertEqual(self.ask(self.anika, "Papa aur Mumma ki parchi")["type"], "clarify")
        self.assertEqual(self.ask(self.anika, "what should Papa take")["type"], "unsupported")
        self.assertEqual(self.ask(self.anika, "Papa Medicine Z")["type"], "empty")
        self.assertEqual(self.ask(self.anika, "Papa latest lab report")["type"], "lab")
        self.assertEqual(self.anika.post("/relationships/papa", json={"label": "Baba"}).status_code, 200)
        self.assertEqual(self.ask(self.anika, "Baba ki parchi", patient="mummy")["record"]["doc"]["id"], "rx-24")

    def test_followups_comparison_and_original(self):
        self.add_sample("rx-27", "2026-11-27", "Medicine A", "Continue")
        self.consent()
        latest = self.ask(self.rohan, "Papa ki latest BP wali parchi dikhao")
        self.assertEqual(latest["record"]["doc"]["id"], "rx-27")
        previous = self.ask(self.rohan, "Purani wali bhi dikhao")
        self.assertEqual(previous["record"]["doc"]["id"], "rx-24")
        self.assertEqual(self.ask(self.rohan, "Show the original")["record"]["doc"]["id"], "rx-24")
        comparison = self.ask(self.rohan, "Dono mein kya change hua?")
        self.assertEqual(comparison["type"], "comparison")
        self.assertEqual([item["doc"]["id"] for item in comparison["records"]], ["rx-24", "rx-27"])
        source = self.ask(self.rohan, "Show the original")
        self.assertEqual(source["type"], "original")
        self.assertEqual(self.rohan.get("/documents/" + source["record"]["doc"]["id"] + "/file").status_code, 200)

    def test_requery_and_revocation_between_turns(self):
        self.consent()
        self.assertEqual(self.ask(self.rohan, "Papa BP medicine")["record"]["doc"]["id"], "rx-24")
        self.add_sample("rx-27", "2026-11-27", "Medicine A", "Continue")
        self.assertEqual(self.ask(self.rohan, "Papa BP medicine")["record"]["doc"]["id"], "rx-27")
        self.add_sample("rx-28", "2026-11-28", "Medicine B", "Unclear")
        self.assertEqual(self.ask(self.rohan, "पापा की बीपी की दवा")["type"], "conflict")
        self.assertTrue(self.ask(self.rohan, "Compare them")["unresolved"])
        self.consent(revoke=True)
        self.assertEqual(self.ask(self.rohan, "Show the original"), {"type": "restricted"})
        self.assertEqual(self.ask(self.rohan, "पुरानी वाली"), {"type": "restricted"})
        self.consent()
        self.assertEqual(self.ask(self.rohan, "Dono mein kya change hua")["type"], "clarify")

    def test_reset_and_identity_switch(self):
        self.ask(self.anika, "Papa BP prescription")
        self.assertEqual(self.anika.post("/ask/reset", json={}).status_code, 200)
        self.assertEqual(self.ask(self.anika, "compare both")["type"], "clarify")
        self.ask(self.anika, "Papa BP prescription")
        self.assertEqual(self.anika.post("/demo/session", json={"actor": "papa"}).status_code, 200)
        self.assertEqual(self.ask(self.anika, "compare both")["type"], "clarify")

    def test_care_draft_requires_explicit_creation_and_assignment(self):
        before = self.anika.get("/tasks").json()
        answer = self.ask(self.anika, "Bhai ko Papa ki medicines collect karne ko bolo")
        self.assertEqual(answer["type"], "task-draft")
        draft = answer["draft"]
        self.assertEqual((draft["patientId"], draft["assignee"], draft["due"]), ("papa", "rohan", None))
        self.assertEqual(before, self.anika.get("/tasks").json())
        self.assertEqual(self.ask(self.anika, "Bhai ko kuch karne ko bolo")["type"], "clarify")
        clarification = self.ask(self.anika, "Bhai ko Papa ki dawai par clinician se clarification ke liye bolo")
        self.assertEqual(clarification["draft"]["title"], "Obtain clarification from the clinician")
        self.assertEqual(self.ask(self.anika, "Ask my brother to collect Papa's medicines tomorrow")["type"], "clarify")
        timed = self.ask(self.anika, "Ask my brother to collect Papa's medicines on 2026-12-01")
        self.assertEqual(timed["draft"]["due"], "2026-12-01")
        saved = self.anika.post("/tasks", json={key: draft[key] for key in ("patientId", "assignee", "title", "due")})
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(self.anika.get(f"/tasks/{saved.json()['id']}").json()["status"], "Draft")
