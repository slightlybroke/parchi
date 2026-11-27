import tempfile
import unittest

from fastapi.testclient import TestClient

from fixtures.make_demo_pdfs import make_pdf, prescription
from .main import create_app
from .storage import Storage

HEADERS = {"X-Parchi-Demo": "workspace"}


class CareTest(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.storage = Storage(directory)
        self.app = create_app(self.storage)
        self.enterContext(TestClient(self.app))
        self.anika, self.papa, self.rohan = (self.sign_in(actor) for actor in ("anika", "papa", "rohan"))

    def sign_in(self, actor):
        client = TestClient(self.app, headers=HEADERS)
        self.addCleanup(client.close)
        self.assertEqual(client.post("/demo/session", json={"actor": actor}).status_code, 200)
        return client

    def grant(self, revoke=False):
        response = self.papa.post("/patients/papa/consents", json={
            "recipient": "rohan", "kind": "Prescription", "revoke": revoke,
        })
        self.assertEqual(response.status_code, 200)

    def task_draft(self):
        self.assertEqual(self.anika.post("/patients/papa/samples/rx-28", json={}).status_code, 200)
        self.assertEqual(self.anika.post("/documents/rx-28/review", json={
            "confirmed": True, "date": "2026-11-28", "medicine": "Medicine B", "condition": "BP", "action": "Unclear",
        }).status_code, 200)
        return {"patientId": "papa", "assignee": "rohan", "title": "Clarify Medicine B at the appointment",
                "sourceId": "rx-28", "discrepancyId": "rx-28", "confirmed": True}

    def assigned(self, confirmed=True):
        form = self.task_draft()
        if not confirmed:
            form.pop("confirmed")
        drafted = self.anika.post("/tasks", json=form)
        self.assertEqual(drafted.status_code, 200 if confirmed else 422, drafted.text)
        if not confirmed:
            return
        task = "/tasks/" + drafted.json()["id"]
        self.assertEqual(self.rohan.get(task + "/handover").status_code, 404)
        self.assertEqual(self.anika.post(task + "/transition", json={"status": "Assigned"}).status_code, 200)
        return task

    def appointment(self, client):
        return client.post("/ask", json={"patientId": "papa",
            "question": "What does Rohan need for Papa’s appointment?"}).json()

    def upload(self, path, data, kind="Prescription"):
        result = self.anika.post(f"/patients/{path}/documents", params={"kind": kind},
                                files={"file": ("fictional.pdf", data, "application/pdf")})
        self.assertEqual(result.status_code, 200, result.text)
        return result.json()["id"]

    def review(self, identity, **fields):
        result = self.anika.post(f"/documents/{identity}/review", json={"confirmed": True, **fields})
        self.assertEqual(result.status_code, 200, result.text)
        return result.json()["revision"]

    def support(self):
        data = make_pdf([prescription("Date: 2026-12-01", "Medication: Medicine B",
                                      "Instructions: Replace Medicine A with Medicine B", "Clinician: Demo Clinician")])
        doc = self.upload("papa", data)
        revision = self.review(doc, date="2026-12-01", medicine="Medicine B", condition="BP",
                               action="Replace", target="Medicine A", clinician="Demo Clinician",
                               sourceText="Replace Medicine A with Medicine B")
        return doc, revision

    def test_handover_assignment_and_revocation_keep_task_independent(self):
        task = self.assigned()
        packet = self.rohan.get(task + "/handover").json()
        self.assertTrue(packet["accessRequired"])
        self.assertNotIn("Medicine B", str(packet))
        self.assertNotIn("rx-28", str(packet))
        self.assertIsNone(packet["discrepancy"])
        self.assertEqual(self.rohan.get("/documents/rx-28/file").status_code, 404)
        self.assertEqual(self.rohan.post(task + "/transition", json={"status": "Accepted"}).status_code, 200)
        self.grant()
        packet = self.rohan.get(task + "/handover").json()
        self.assertEqual(packet["sources"][0]["id"], "rx-28")
        self.assertEqual(packet["task"]["title"], "Request clarification from the clinician")
        self.assertIsNone(packet["observation"])
        self.assertIsNotNone(self.anika.get(task + "/handover").json()["observation"])
        self.assertEqual(self.appointment(self.anika)["type"], "handover-preview")
        self.grant(revoke=True)
        self.assertTrue(self.rohan.get(task + "/handover").json()["accessRequired"])
        self.assertNotIn("Medicine B", str(self.rohan.get("/tasks").json()))
        self.assertEqual(self.appointment(self.rohan), {"type": "empty"})
        self.assertEqual(self.rohan.post(task + "/transition", json={"status": "Completed"}).status_code, 200)
        self.assertEqual(self.anika.get(task + "/handover").json()["discrepancy"]["status"], "Unresolved")

    def test_partial_doctor_summary_excludes_unreviewed_and_unauthorized_records(self):
        url = "/patients/papa/doctor-summary"
        self.assertEqual(self.rohan.get(url).status_code, 403)
        self.grant()
        pending = self.upload("papa", make_pdf([prescription("Medication: Hidden draft")]))
        self.assertEqual(self.anika.post(f"/documents/{pending}/draft", json={"medicine": "Hidden draft"}).status_code, 200)
        response = self.rohan.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["cache-control"], "private, no-store")
        result = response.json()
        self.assertTrue(result["partial"])
        self.assertEqual(result["patient"], "Dev Rao")
        self.assertEqual([entry["source"]["id"] for entry in result["records"]], ["rx-24"])
        self.assertNotIn("HbA1c", response.text)
        self.assertNotIn("Hidden draft", response.text)
        self.assertIn("HbA1c", self.anika.get(url).text)
        answer = self.rohan.post("/ask", json={"patientId": "papa",
            "question": "Papa ki medical history doctor ko dikhane ke liye ready karo"}).json()
        self.assertTrue(answer["summary"]["partial"])
        self.grant(revoke=True)
        self.assertEqual(self.rohan.get(url).status_code, 403)

    def test_attachment_and_source_confirmation_have_separate_outcomes(self):
        task = self.assigned()
        self.grant()
        support, revision = self.support()
        attach = {"sourceId": support, "confirmed": True}
        self.assertEqual(self.rohan.post(task + "/evidence", json=attach).status_code, 403)
        self.assertEqual(self.rohan.post(task + "/transition", json={"status": "Accepted"}).status_code, 200)
        self.assertEqual(self.rohan.post(task + "/evidence", json={"sourceId": support}).status_code, 422)
        self.assertEqual(self.rohan.post(task + "/evidence", json=attach).status_code, 200)
        self.assertEqual(self.rohan.post(task + "/evidence", json=attach).status_code, 200)
        packet = self.rohan.get(task + "/handover").json()
        self.assertEqual([item["revision"] for item in packet["attachments"]], [revision])
        self.assertEqual(packet["discrepancy"]["status"], "Unresolved")
        self.assertEqual(self.rohan.post(task + "/transition", json={"status": "Completed"}).status_code, 200)
        self.assertEqual(self.anika.post("/documents/rx-28/confirmation", json={
            "sourceId": support, "attribution": "Demo Clinician", "confirmed": True,
        }).status_code, 200)
        result = self.rohan.get(task + "/handover").json()
        self.assertEqual(result["discrepancy"]["confirmation"]["id"], support)
        timeline = self.rohan.get("/patients/papa/timeline").json()
        self.assertEqual(timeline["discrepancies"][0]["careTasks"][0]["id"], task.split("/")[-1])
        resolved = self.rohan.post("/ask", json={"patientId": "papa", "question": "Papa BP medicine"}).json()
        self.assertEqual(resolved["record"]["event"]["medicine"], "Medicine B")
        self.assertEqual(resolved["record"]["event"]["action"], "Replace")
        with TestClient(create_app(self.storage), headers=HEADERS) as restarted:
            self.assertEqual(restarted.post("/demo/session", json={"actor": "rohan"}).status_code, 200)
            restored = restarted.get(task + "/handover").json()
            self.assertEqual(restored["task"]["status"], "Completed")
            self.assertEqual(restored["attachments"][0]["revision"], revision)
            self.assertEqual(restored["discrepancy"]["confirmation"]["id"], support)

    def test_cross_patient_and_insufficient_evidence(self):
        task = self.assigned()
        self.grant()
        self.assertEqual(self.rohan.post(task + "/transition", json={"status": "Accepted"}).status_code, 200)
        other = self.upload("mummy", make_pdf([["Patient: Meera Rao", "Date: 2026-12-01"]]))
        self.review(other, date="2026-12-01")
        self.assertEqual(self.rohan.post(task + "/evidence", json={"sourceId": other, "confirmed": True}).status_code, 404)
        lab = self.upload("papa", make_pdf([["Patient: Dev Rao", "Document type: Lab report"]]), kind="Lab report")
        self.review(lab, date="2026-12-02", observation="Fictional lab observation")
        self.assertEqual(self.rohan.post(task + "/evidence", json={"sourceId": lab, "confirmed": True}).status_code, 404)
        source = self.upload("papa", make_pdf([prescription("Date: 2026-12-03", "Medication: Medicine B")]))
        self.review(source, date="2026-12-03", medicine="Medicine B", condition="BP", action="Reported")
        self.assertEqual(self.rohan.post(task + "/evidence", json={"sourceId": source, "confirmed": True}).status_code, 200)
        self.assertEqual(self.anika.post("/documents/rx-28/confirmation", json={
            "sourceId": source, "attribution": "Demo Clinician", "confirmed": True,
        }).status_code, 422)
        self.assertEqual(self.rohan.post(task + "/transition", json={"status": "Completed"}).status_code, 200)
        self.assertEqual(self.rohan.get(task + "/handover").json()["discrepancy"]["status"], "Unresolved")

    def test_contextual_voice_drafts_require_confirmation(self):
        self.assigned(confirmed=False)
        before = len(self.anika.get("/tasks").json())
        answer = self.anika.post("/ask", json={"patientId": "papa",
            "question": "Doctor se ye change confirm karne ko bolo"}).json()
        self.assertEqual(answer["draft"]["discrepancyId"], "rx-28")
        self.assertIsNone(answer["draft"]["assignee"])
        self.assertEqual(len(self.anika.get("/tasks").json()), before)
        collect = self.anika.post("/ask", json={"patientId": "papa",
            "question": "Bhai ko Papa ki medicines lane ko bolo"}).json()
        self.assertEqual(collect["draft"]["assignee"], "rohan")
