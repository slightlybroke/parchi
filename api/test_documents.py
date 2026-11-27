import io
import tempfile
import unittest

from fastapi.testclient import TestClient
from PIL import Image

from fixtures.make_demo_pdfs import make_pdf, prescription
from .main import create_app
from .storage import Storage

HEADERS = {"X-Parchi-Demo": "workspace"}


class DocumentsTest(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.storage = Storage(directory)
        self.app = create_app(self.storage)
        self.enterContext(TestClient(self.app))
        self.anika, self.papa, self.rohan = (self.actor(name) for name in ("anika", "papa", "rohan"))

    def actor(self, name):
        client = TestClient(self.app, headers=HEADERS)
        self.addCleanup(client.close)
        response = client.post("/demo/session", json={"actor": name})
        self.assertEqual(response.status_code, 200)
        return client

    def upload(self, content, client=None, patient="papa", kind="Prescription"):
        return (client or self.anika).post(f"/patients/{patient}/documents", params={"kind": kind},
                                          files={"file": ("client-name.ignored", content, "text/plain")})

    def pdf(self, *lines):
        return make_pdf([prescription(*lines)])

    def created(self, content, **kwargs):
        response = self.upload(content, **kwargs)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["id"]

    def review(self, doc, *, expected=200, **data):
        response = self.anika.post(f"/documents/{doc}/review", json={"confirmed": True, **data})
        self.assertEqual(response.status_code, expected, response.text)
        return response.json()

    def ask(self, client=None, question="Papa BP medicine"):
        response = (client or self.anika).post("/ask", json={"patientId": "papa", "question": question})
        self.assertEqual(response.status_code, 200)
        return response.json()

    def medication(self, day, medicine, action, *, target="", effective=None, clinician=""):
        line = f"{action} {medicine}" if action != "Replace" else f"Replace {target} with {medicine}"
        content = self.pdf(f"Date: {day}", f"Medication: {medicine}", f"Action: {action}",
                           f"Instructions: {line}", f"Clinician: {clinician}")
        doc = self.created(content)
        self.review(doc, date=day, effectiveDate=effective, medicine=medicine, condition="BP",
                    action=action, target=target, sourceText=line, clinician=clinician)
        return doc

    def test_actual_pdf_and_draft_correction_idempotency(self):
        data = self.pdf("Date: 2026-11-29", "Medication: Fictional Z", "Action: Continue", "Strength: Test entry")
        doc = self.created(data)
        detail = self.anika.get(f"/documents/{doc}").json()
        self.assertEqual(detail["proposal"]["medicine"], "Fictional Z")
        self.assertEqual(detail["proposal"]["date"], "2026-11-29")
        self.assertIn("Fictional Z", detail["rawPages"][0])
        self.assertEqual(self.anika.get(f"/documents/{doc}/file").content, data)

        self.assertNotIn("client-name", str(detail))
        self.assertEqual(self.upload(data).json(), {"id": doc, "duplicate": True})
        self.assertEqual(self.anika.post(f"/documents/{doc}/draft", json={"medicine": "Draft value"}).status_code, 200)
        self.assertEqual(self.anika.get(f"/documents/{doc}").json()["draft"]["medicine"], "Draft value")
        self.assertEqual(self.ask()["record"]["event"]["medicine"], "Medicine A")
        fields = {"date": "2026-11-29", "medicine": "Fictional Z", "condition": "BP", "action": "Continue"}
        first = self.review(doc, **fields)
        self.assertEqual(first, self.review(doc, **fields))
        second = self.review(doc, **{**fields, "medicine": "Fictional Z corrected", "corrects": first["revision"]})
        history = self.anika.get(f"/documents/{doc}").json()["reviewHistory"]
        self.assertEqual([row["revision"] for row in history], [second["revision"], first["revision"]])
        self.assertEqual(history[0]["supersedes"], first["revision"])
        latest = self.ask(question="Papa latest prescription")
        self.assertEqual(latest["record"]["event"]["medicine"], "Fictional Z corrected")
        self.assertEqual(self.anika.get(f"/documents/{doc}/file").content, data)

    def test_unlabelled_explicit_action_proposal(self):
        doc = self.created(make_pdf([["Prescription", "Patient name: Dev Rao", "Date: 2026-09-07",
                                      "Start Fictional L"]]))
        proposal = self.anika.get(f"/documents/{doc}").json()["proposal"]
        self.assertEqual((proposal["medicine"], proposal["action"], proposal["sourceText"]),
                         ("Fictional L", "Start", "Start Fictional L"))

    def test_image_upload_and_manual_review(self):
        for kind, mime in (("PNG", "image/png"), ("JPEG", "image/jpeg")):
            with self.subTest(kind=kind):
                buffer = io.BytesIO()
                Image.new("RGB", (38, 25), "white").save(buffer, format=kind)
                data = buffer.getvalue()
                doc = self.created(data, kind="Lab report")
                found = self.anika.get(f"/documents/{doc}").json()
                self.assertEqual(found["ingestionStatus"], "manual")
                self.assertEqual(found["rawPages"], [])
                original = self.anika.get(f"/documents/{doc}/file")
                self.assertEqual(original.headers["content-type"], mime)
                self.assertEqual(original.content, data)
                self.review(doc, date="2026-11-29", observation=f"{kind} fictional observation")

    def test_invalid_oversized_corrupted_and_page_limit(self):
        for data, expected in (
            (b"", 422), (b"not a PDF", 415), (b"%PDF-1.7\nbroken", 422),
            (b"\xff\xd8\xffbroken", 422), (b"x" * (8 * 1024 * 1024 + 1), 413),
            (make_pdf([["fictional"]] * 21), 422),
        ):
            with self.subTest(expected=expected, length=len(data)):
                self.assertEqual(self.upload(data).status_code, expected)

    def test_out_of_order_replacement_discontinuation_and_omission(self):
        replacement = self.medication("2026-12-01", "Fictional R", "Replace", target="Medicine A", effective="2026-12-02")
        self.medication("2026-11-29", "Medicine A", "Continue")
        self.assertEqual(self.ask()["record"]["doc"]["id"], replacement)
        omission = self.created(self.pdf("Date: 2026-12-03", "Follow-up: Fictional check"))
        self.review(omission, date="2026-12-03", followUp="Fictional check")
        self.assertEqual(self.ask()["record"]["doc"]["id"], replacement)
        stop = self.medication("2026-12-04", "Fictional R", "Stop")
        self.assertEqual(self.ask()["record"]["event"]["action"], "Stop")
        self.assertEqual(self.ask()["record"]["doc"]["id"], stop)
        self.assertEqual(self.ask(question="Papa BP medicine history")["type"], "history")

    def test_ambiguity_and_separate_confirmation(self):
        doc = self.created(self.pdf("Date: 2026-12-01", "Medication: Fictional U", "Action: Unclear"))
        self.review(doc, date="2026-12-01", medicine="Fictional U", condition="BP", action="Unclear")
        self.assertEqual(self.ask()["type"], "conflict")
        url = f"/documents/{doc}/confirmation"
        form = {"sourceId": doc, "attribution": "Demo clinician", "confirmed": True}
        self.assertEqual(self.anika.post(url, json=form).status_code, 422)
        unrelated = self.medication("2026-12-02", "Fictional unrelated", "Start", clinician="Demo clinician")
        self.assertEqual(self.anika.post(url, json={**form, "sourceId": unrelated}).status_code, 422)
        replacement = self.medication("2026-12-02", "Fictional U", "Replace", target="Medicine A", clinician="Demo clinician")
        self.assertEqual(self.ask()["type"], "conflict")
        self.assertEqual(self.anika.post(url, json={**form, "sourceId": replacement, "attribution": "Wrong attribution"}).status_code, 422)
        self.assertEqual(self.anika.post(url, json={**form, "sourceId": replacement}).status_code, 200)
        confirmed = self.ask()
        self.assertEqual(confirmed["type"], "history")
        self.assertIn(replacement, [item["doc"]["id"] for item in confirmed["records"]])

    def test_date_and_patient_mismatches_require_acknowledgment(self):
        doc = self.created(self.pdf("Patient: Someone Else", "Date: 2026-12-01",
                                   "Encounter date: 2026-12-02", "Medication: Fictional H", "Action: Continue"))
        detail = self.anika.get(f"/documents/{doc}").json()
        self.assertTrue(detail["proposal"]["dateConflict"])
        self.assertNotIn("date", detail["proposal"])
        self.review(doc, expected=422, medicine="Fictional H", condition="BP", action="Continue")
        self.review(doc, resolvedMismatch=True, medicine="Fictional H", condition="BP", action="Continue")
        self.assertIn(self.ask()["type"], ("uncertain", "conflict"))
        item = next(row for row in self.anika.get("/patients/papa/timeline").json()["records"] if row["doc"]["id"] == doc)
        self.assertEqual(item["event"]["date"], "")
        other = self.created(make_pdf([["Patient: Someone Else", "Medication: Fictional K"]]))
        self.assertTrue(self.anika.get(f"/documents/{other}").json()["patientMismatch"])
        self.review(other, expected=422)
        known = self.created(make_pdf([["Patient: Meera Rao", "Medication: Fictional N"]]))
        self.review(known, expected=422, resolvedMismatch=True)

    def test_permissions_and_bytes_after_restart(self):
        data = self.pdf("Date: 2026-12-01", "Medication: Fictional P")
        self.assertEqual(self.upload(data, client=self.rohan).status_code, 403)
        doc = self.created(data)
        self.review(doc, date="2026-12-01", medicine="Fictional P", condition="BP", action="Continue")
        path = f"/documents/{doc}"
        self.assertEqual(self.rohan.get(path).status_code, 404)
        consent = {"recipient": "rohan", "kind": "Prescription"}
        grant_path = "/patients/papa/consents"
        self.assertEqual(self.papa.post(grant_path, json=consent).status_code, 200)
        self.assertEqual(self.rohan.get(path + "/file").content, data)
        pending = self.created(self.pdf("Date: 2026-12-02", "Medication: Private draft"))
        self.assertEqual(self.rohan.get(f"/documents/{pending}").status_code, 404)
        self.assertEqual(self.rohan.get("/patients/anika/timeline").json()["records"], [])
        self.assertEqual(self.papa.post(grant_path, json={**consent, "revoke": True}).status_code, 200)
        self.assertEqual(self.rohan.get(path).status_code, 404)
        self.assertEqual(self.rohan.get(path + "/file").status_code, 404)
        self.assertEqual(self.rohan.get("/patients/papa/timeline").json()["records"], [])
        self.assertEqual(self.ask(self.rohan), {"type": "restricted"})
        with TestClient(create_app(self.storage), headers=HEADERS) as restarted:
            self.assertEqual(restarted.post("/demo/session", json={"actor": "anika"}).status_code, 200)
            self.assertEqual(restarted.get(path + "/file").content, data)
            self.assertEqual(restarted.get(path).json()["reviewHistory"][0]["medicine"], "Fictional P")
