import json
import re
from datetime import datetime, timezone
from uuid import uuid4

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
    rows = db.execute(f"""SELECT d.metadata FROM documents d
        WHERE {SCOPE} AND (:patient IS NULL OR d.patient = :patient)
        AND (:id IS NULL OR d.id = :id)""", {"actor": actor, "patient": patient, "id": doc_id})
    return [json.loads(row["metadata"]) for row in rows]


def document(db, actor, doc_id):
    result = documents(db, actor, doc_id=doc_id)
    if not result:
        raise missing()
    return result[0]


def records(db, actor, patient=None):
    rows = db.execute(f"""SELECT d.metadata,e.detail FROM documents d
        JOIN events e ON e.document=d.id WHERE {SCOPE}
        AND (:patient IS NULL OR d.patient = :patient)
        ORDER BY e.effective_date DESC, d.id DESC""", {"actor": actor, "patient": patient})
    return [{"doc": json.loads(row["metadata"]), "event": json.loads(row["detail"])} for row in rows]


def disagreements(db, scoped_records):
    by_id = {entry["doc"]["id"]: entry for entry in scoped_records}
    return [{"unclear": by_id[row["unclear"]], "earlier": by_id[row["earlier"]]}
            for row in db.execute("SELECT unclear,earlier FROM discrepancies")
            if row["unclear"] in by_id and row["earlier"] in by_id]


def review(db, actor, doc_id, form):
    doc = document(db, actor, doc_id)
    patient = doc["patientId"]
    if not manages(db, actor, patient) or doc["kind"] != "Prescription":
        raise denied()
    if db.execute("SELECT 1 FROM events WHERE document=?", (doc_id,)).fetchone():
        raise conflict()
    event = {"documentId": doc_id, "page": 1, "patientId": patient, "reviewer": actor,
             **form.model_dump(mode="json", exclude={"confirmed"})}
    if doc.get("uncertain") and event["action"] != "Unclear":
        raise Problem(422, "unclear_source", "This fictional source leaves the action unclear.")
    db.execute("INSERT INTO events VALUES (?,?,?,?)", (doc_id, actor, event["date"], encode(event)))
    timeline = records(db, actor, patient)
    for entry in timeline:
        unclear = entry["event"]
        if entry["doc"]["kind"] != "Prescription" or unclear["action"] != "Unclear":
            continue
        earlier = next((item["event"] for item in timeline
                        if item["doc"]["kind"] == "Prescription"
                        and item["event"]["date"] <= unclear["date"]
                        and item["event"]["condition"].casefold() == unclear["condition"].casefold()
                        and item["event"]["medicine"] != unclear["medicine"]
                        and item["event"]["action"] not in ("Unclear", "Stop")), None)
        if earlier:
            db.execute("INSERT OR IGNORE INTO discrepancies VALUES (?,?)",
                       (unclear["documentId"], earlier["documentId"]))
    audit(db, actor, "document:review", doc_id)


def task_views(db, actor, task_id=None):
    rows = db.execute(f"""SELECT * FROM tasks WHERE {TASK_SCOPE}
         AND (:id IS NULL OR id=:id) ORDER BY rowid DESC""", {"actor": actor, "id": task_id})
    result = []
    for row in rows:
        task = {key: row[key] for key in ("id", "creator", "assignee", "title", "due", "status")}
        task["patientId"] = row["patient"]
        if row["source"] and documents(db, actor, doc_id=row["source"]):
            task["sourceId"] = row["source"]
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
    conflicts = disagreements(db, scoped) if not lab and not follow_up else []
    if conflicts:
        return {"type": "conflict", "records": [conflicts[0]["unclear"], conflicts[0]["earlier"]]}
    if follow_up:
        scoped = [item for item in scoped if item["doc"].get("followUp")]
    if not scoped:
        return {"type": "empty"}
    if history:
        return {"type": "history", "records": scoped}
    return {"type": "lab" if lab else "follow-up" if follow_up else "prescription", "record": scoped[0]}
