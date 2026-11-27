import json
import re
from datetime import datetime, timezone
from uuid import uuid4

from . import temporal
from .storage import encode

KINDS = ("Prescription", "Lab report", "Visit note")
SCOPE = """(d.patient = :actor OR EXISTS (
    SELECT 1 FROM consents c WHERE c.patient = d.patient AND c.recipient = :actor
    AND c.kind = d.kind AND c.revoked = 0))"""
TASK_SCOPE = "(patient = :actor OR creator = :actor OR (assignee = :actor AND status <> 'Draft'))"


class Problem(Exception):
    def __init__(self, status, code, message):
        self.status, self.code, self.message = status, code, message


def missing():
    return Problem(404, "unavailable", "This resource is unavailable.")


def denied():
    return Problem(403, "restricted", "This action is outside your current demo access.")


def conflict():
    return Problem(409, "state_conflict", "This action is unavailable in the current state.")


def audit(db, actor, action, object_id):
    db.execute("INSERT INTO audit(actor,action,object_id,at) VALUES (?,?,?,?)",
               (actor, action, object_id, datetime.now(timezone.utc).isoformat()))


def readable(db, actor, patient, kind):
    return actor == patient or db.execute(
        "SELECT 1 FROM consents WHERE patient=? AND recipient=? AND kind=? AND revoked=0",
        (patient, actor, kind),
    ).fetchone() is not None


def manages(db, actor, patient):
    return actor == patient or db.execute(
        "SELECT 1 FROM relationships WHERE actor=? AND patient=? AND can_review=1", (actor, patient)
    ).fetchone() is not None


def documents(db, actor, patient=None, doc_id=None):
    rows = db.execute(f"""SELECT d.metadata,r.detail AS reviewed,i.uploaded_at,i.status FROM documents d
        LEFT JOIN ingestion i ON i.document=d.id
        LEFT JOIN review_revisions r ON r.id=(SELECT MAX(id) FROM review_revisions WHERE document=d.id)
        WHERE {SCOPE} AND (:patient IS NULL OR d.patient = :patient)
        AND (i.document IS NULL OR r.id IS NOT NULL OR d.patient=:actor OR EXISTS (
            SELECT 1 FROM relationships WHERE actor=:actor AND patient=d.patient AND can_review=1))
        AND (:id IS NULL OR d.id = :id)""", {"actor": actor, "patient": patient, "id": doc_id})
    return [project_document(row) for row in rows]


def project_document(row):
    doc = json.loads(row["metadata"])
    if row["uploaded_at"]:
        doc.update(uploadedAt=row["uploaded_at"], ingestionStatus=row["status"])
    if row["reviewed"]:
        reviewed = json.loads(row["reviewed"])
        for field in ("date", "issuer", "followUp", "observation"):
            doc[field] = reviewed.get(field) or ""
    return doc


def document(db, actor, doc_id):
    result = documents(db, actor, doc_id=doc_id)
    if not result:
        raise missing()
    return result[0]


def records(db, actor, patient=None):
    rows = db.execute(f"""SELECT d.metadata,i.uploaded_at,i.status,r.detail AS reviewed,
        COALESCE(r.detail,e.detail) AS detail, r.id AS revision, r.supersedes AS supersedes,
        r.reviewed_at AS reviewed_at FROM documents d
        LEFT JOIN ingestion i ON i.document=d.id
        LEFT JOIN events e ON e.document=d.id
        LEFT JOIN review_revisions r ON r.id=(SELECT MAX(id) FROM review_revisions WHERE document=d.id)
        WHERE {SCOPE} AND (e.document IS NOT NULL OR r.id IS NOT NULL)
        AND (:patient IS NULL OR d.patient = :patient)
        """, {"actor": actor, "patient": patient})
    entries = [{"doc": project_document(row), "event": {
        **json.loads(row["detail"]), "revision": row["revision"] or 0,
        "supersedes": row["supersedes"], "reviewedAt": row["reviewed_at"],
        "reviewStatus": "reviewed", "clinicalConfirmation": "not-established",
    }} for row in rows]
    return sorted(entries, key=lambda item: temporal.chronology(item["event"]), reverse=True)


def disagreements(db, scoped_records):
    ids = {entry["event"]["revision"] for entry in scoped_records}
    return temporal.conflicts(scoped_records, (
        row for row in db.execute("SELECT * FROM source_confirmations ORDER BY id")
        if row["disputed_revision"] in ids and row["source_revision"] in ids
    ))


def reviewable(db, actor, doc_id):
    doc = document(db, actor, doc_id)
    if not manages(db, actor, doc["patientId"]):
        raise denied()
    return doc


def review(db, actor, doc, form, detail):
    doc_id = doc["id"]
    event = {**form.model_dump(mode="json", exclude={"confirmed", "corrects"}),
             "documentId": doc_id, "patientId": doc["patientId"], "reviewer": actor}
    event["date"] = event["date"] or ""
    if form.page > detail.get("pageCount", 1):
        raise Problem(422, "invalid_evidence_page", "Choose a page from the original.")
    proposal = detail.get("proposal", {})
    if detail.get("differentKnownPatient"):
        raise Problem(422, "different_patient", "The source names another demo patient. Upload the file under the correct profile.")
    event["fieldOrigins"] = {
        field: "extracted-reviewed" if proposal.get(field) == event[field] else "manual-reviewed"
        for field in ("date", "effectiveDate", "medicine", "condition", "patientName", "issuer", "clinician",
                      "strength", "instructions", "followUp", "observation", "target", "sourceText")
        if event[field]
    }
    if (detail.get("patientMismatch") or detail.get("categoryMismatch") or proposal.get("dateConflict")) and not form.resolvedMismatch:
        raise Problem(422, "source_mismatch", "Check the flagged patient, category or date before confirming.")
    if event["action"] == "Replace" and (not event["target"] or temporal.name(event["target"]) == temporal.name(event["medicine"])):
        raise Problem(422, "replacement_target_required", "Enter the distinct medication explicitly replaced in the source.")
    if event["action"] != "Unclear" and not event["medicine"]:
        raise Problem(422, "medicine_required", "Enter the documented medication or leave its action unknown.")
    if (doc.get("uncertain") or proposal.get("actionDeclaredUnclear")) and event["action"] != "Unclear":
        raise Problem(422, "unclear_source", "This source explicitly leaves the action unclear. Record separate confirmation if available.")
    if event["action"] in ("Start", "Stop", "Replace", "Change"):
        terms = {"Start": r"\b(start|initiat\w*)\b", "Stop": r"\b(stop|discontinu\w*)\b",
                 "Replace": r"\breplac\w*\b", "Change": r"\b(chang\w*|revis\w*)\b"}
        evidence = event["sourceText"]
        page_text = detail.get("rawPages", [])
        if (not re.search(terms[event["action"]], evidence, re.I)
            or re.search(r"\b(not|never|unclear|unknown|possibly|maybe|consider|if)\b|\?", evidence, re.I)
            or temporal.name(event["medicine"]) not in temporal.name(evidence)
            or (event["action"] == "Replace" and temporal.name(event["target"]) not in temporal.name(evidence))
            or (page_text and page_text[form.page - 1].strip()
                and temporal.name(evidence) not in temporal.name(page_text[form.page - 1]))):
            raise Problem(422, "explicit_evidence_required", "Quote the source line showing the medicine and explicit action.")
    last = db.execute("SELECT id,detail FROM review_revisions WHERE document=? ORDER BY id DESC LIMIT 1", (doc_id,)).fetchone()
    legacy = db.execute("SELECT 1 FROM events WHERE document=?", (doc_id,)).fetchone()
    if last and json.loads(last["detail"]) == event:
        return last["id"]
    current = last["id"] if last else 0 if legacy else None
    if current != form.corrects:
        raise conflict()
    revision = db.execute("""INSERT INTO review_revisions(document,reviewer,supersedes,effective_date,reviewed_at,detail)
                           VALUES (?,?,?,?,?,?)""", (doc_id, actor, last["id"] if last else None, temporal.chronology(event),
                            datetime.now(timezone.utc).isoformat(), encode(event))).lastrowid
    db.execute("DELETE FROM review_drafts WHERE document=?", (doc_id,))
    audit(db, actor, "document:review", doc_id)
    return revision


def task_views(db, actor, task_id=None):
    rows = db.execute(f"""SELECT * FROM tasks WHERE {TASK_SCOPE}
         AND (:id IS NULL OR id=:id) ORDER BY rowid DESC""", {"actor": actor, "id": task_id})
    result = []
    for row in rows:
        task = {key: row[key] for key in ("id", "creator", "assignee", "title", "due", "status")}
        task["patientId"] = row["patient"]
        if row["source"]:
            if documents(db, actor, doc_id=row["source"]):
                task["sourceId"] = row["source"]
            else:
                task["title"] = "Care responsibility · source access restricted"
        task["history"] = [
            {"actor": entry["actor"], "action": entry["action"].split(":", 1)[1], "at": entry["at"]}
            for entry in db.execute("SELECT * FROM audit WHERE object_id=? AND action LIKE 'task:%' ORDER BY id",
                                    (row["id"],))
        ]
        result.append(task)
    return result


def create_task(db, actor, form):
    if not manages(db, actor, form.patientId):
        raise denied()
    if not db.execute("SELECT 1 FROM actors WHERE id=?", (form.assignee,)).fetchone():
        raise Problem(422, "invalid_assignee", "Choose a valid demo assignee.")
    if form.sourceId and document(db, actor, form.sourceId)["patientId"] != form.patientId:
        raise missing()
    identity = uuid4().hex
    db.execute("INSERT INTO tasks VALUES (?,?,?,?,?,?,?, 'Draft')",
               (identity, form.patientId, actor, form.assignee, form.sourceId, form.title,
                form.due.isoformat() if form.due else ""))
    audit(db, actor, "task:Draft", identity)
    return identity


def transition(db, actor, task_id, status):
    found = task_views(db, actor, task_id)
    if not found:
        raise missing()
    task = found[0]
    old = task["status"]
    owner = actor == task["creator"]
    assignee = actor == task["assignee"]
    permitted = {
        "Assigned": owner and old == "Draft",
        "Accepted": assignee and old == "Assigned",
        "Completed": assignee and old == "Accepted",
        "Cancelled": owner and old in ("Draft", "Assigned", "Accepted"),
    }
    if not permitted[status]:
        raise conflict()
    db.execute("UPDATE tasks SET status=? WHERE id=?", (status, task_id))
    audit(db, actor, f"task:{status}", task_id)


def snapshot(db, actor):
    scoped = records(db, actor)
    profiles = {row["id"]: json.loads(row["profile"]) for row in db.execute("SELECT * FROM people")}
    return {
        "actor": actor, "family": profiles, "documents": documents(db, actor),
        "events": [item["event"] for item in scoped], "discrepancies": disagreements(db, scoped),
        "tasks": task_views(db, actor),
        "capabilities": {patient: {"manage": manages(db, actor, patient),
                                   "read": [kind for kind in KINDS if readable(db, actor, patient, kind)]}
                         for patient in profiles},
        "grants": [{"patientId": row["patient"], "recipient": row["recipient"], "kind": row["kind"],
                    "operation": "read", "revoked": bool(row["revoked"])} for row in db.execute(
                        "SELECT * FROM consents WHERE patient=? OR recipient=?", (actor, actor))],
        "requests": [dict(row) for row in db.execute(
            "SELECT * FROM requests WHERE patient=? OR actor=?", (actor, actor))],
        "relationships": {actor: {row["patient"]: row["label"] for row in db.execute(
            "SELECT patient,label FROM relationships WHERE actor=?", (actor,))}},
    }


def answer(db, actor, patient, question):
    query = question.casefold()
    people = db.execute("SELECT id,profile FROM people")
    mentioned = [row["id"] for row in people if json.loads(row["profile"])["name"].casefold() in query
                 or (row["id"] == "papa" and "पापा" in query) or (row["id"] == "mummy" and "मम्मी" in query)]
    if len(mentioned) > 1 or (mentioned and mentioned[0] != patient):
        return {"type": "clarify"}
    if re.search(r"what should|which should|diagnos|treat|ऐसी दवा बताओ", query):
        return {"type": "unsupported"}
    if re.search(r"task|handover|काम", query):
        return {"type": "task" if manages(db, actor, patient) else "restricted"}
    lab = re.search(r"lab|blood|रिपोर्ट", query)
    history = re.search(r"history|changes|इतिहास", query)
    follow_up = re.search(r"follow.up|फॉलो", query)
    bp = re.search(r"\bbp\b", query)
    if not (lab or history or follow_up or bp or re.search(r"prescription|medicine|दवा|dawai|dawa", query)):
        return {"type": "unsupported"}
    kind = "Lab report" if lab else "Prescription"
    if not readable(db, actor, patient, kind):
        return {"type": "restricted"}
    scoped = [item for item in records(db, actor, patient) if item["doc"]["kind"] == kind
              and (not bp or item["event"]["condition"].casefold() == "bp")]
    conflicts = [item for item in disagreements(db, scoped) if not item.get("confirmation")] if not lab else []
    if conflicts:
        return {"type": "conflict", "records": [conflicts[0]["unclear"], conflicts[0]["earlier"]]}
    if follow_up:
        scoped = [item for item in scoped if item["doc"].get("followUp")]
    if not scoped:
        return {"type": "empty"}
    if history:
        return {"type": "history", "records": scoped}
    if not lab and not follow_up:
        medication_query = bool(bp or re.search(r"medicine|medication|दवा|dawai|dawa", query))
        date_key = temporal.chronology if medication_query else lambda event: event.get("date") or ""
        if any(not date_key(item["event"]) for item in scoped):
            return {"type": "uncertain", "records": scoped[:5]}
        if medication_query:
            active = temporal.documented_medications(scoped)
            if len(active) > 1:
                return {"type": "history", "records": active}
            if active:
                scoped = active
            elif scoped[0]["event"]["action"] in ("Unclear", "Reported"):
                return {"type": "uncertain", "records": scoped[:5]}
        else:
            scoped.sort(key=lambda item: item["event"].get("date") or "", reverse=True)
    return {"type": "lab" if lab else "follow-up" if follow_up else "prescription", "record": scoped[0]}
