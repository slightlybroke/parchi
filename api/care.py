"""Permission-checked views over existing task, review and consent data."""
import json
from datetime import datetime, timezone

from . import domain


def reviewed_source(item):
    doc, event = item["doc"], item["event"]
    return {"id": doc["id"], "title": doc["title"], "kind": doc["kind"],
            "date": event["date"], "page": event["page"]}


def handover(db, actor, task_id):
    found = domain.task_views(db, actor, task_id)
    if not found:
        raise domain.missing()
    task = found[0]
    raw = db.execute("SELECT source FROM tasks WHERE id=?", (task_id,)).fetchone()
    linked = db.execute("SELECT discrepancy FROM care_context WHERE task=?", (task_id,)).fetchone()
    rows = domain.records(db, actor, task["patientId"])
    by_doc = {item["doc"]["id"]: item for item in rows}
    source = by_doc.get(task.get("sourceId"))
    attachments = []
    restricted = bool(raw["source"] and not task.get("sourceId"))
    if restricted:
        return {"task": task, "sources": [], "attachments": [], "observation": None, "discrepancy": None,
                "accessRequired": True, "canAttach": False}
    for entry in db.execute("""SELECT r.document,e.revision,e.actor,e.attached_at FROM task_evidence e
                              JOIN review_revisions r ON r.id=e.revision WHERE e.task=? ORDER BY e.attached_at""",
                            (task_id,)):
        item = by_doc.get(entry["document"])
        if not item:
            restricted = True
            continue
        attachments.append({"source": reviewed_source(item), "revision": entry["revision"], "actor": entry["actor"],
                            "attachedAt": entry["attached_at"], "superseded": entry["revision"] != item["event"]["revision"]})
    dispute = next((item for item in domain.disagreements(db, rows)
                    if linked and item["unclear"]["doc"]["id"] == linked["discrepancy"]), None)
    observation = next((item for item in rows if item["doc"].get("observation")), None)
    discrepancy = None
    if dispute:
        confirmation = dispute.get("confirmation")
        discrepancy = {
            "status": "Clinician source recorded" if confirmation else "Unresolved",
            "sources": [reviewed_source(dispute["earlier"]), reviewed_source(dispute["unclear"])],
            "confirmation": reviewed_source(confirmation["source"]) if confirmation else None,
        }
    elif linked and source:
        discrepancy = {"status": "Review changed · check Memory", "sources": [reviewed_source(source)], "confirmation": None}
    return {
        "task": task, "sources": [reviewed_source(source)] if source else [],
        "attachments": attachments, "accessRequired": restricted,
        "observation": {"value": observation["doc"]["observation"], "source": reviewed_source(observation)} if observation else None,
        "discrepancy": discrepancy,
        "canAttach": bool(linked and source and task["assignee"] == actor and task["status"] in ("Accepted", "Completed")),
    }


def attach(db, actor, task_id, source_id):
    packet = handover(db, actor, task_id)
    if not packet["canAttach"]:
        raise domain.denied()
    task = packet["task"]
    evidence = next((item for item in domain.records(db, actor, task["patientId"])
                     if item["doc"]["id"] == source_id and item["event"]["revision"] > 0), None)
    existing = {source["id"] for source in (packet["discrepancy"] or {}).get("sources", [])}
    if not evidence or source_id in existing:
        raise domain.missing()
    now = datetime.now(timezone.utc).isoformat()
    if db.execute("INSERT OR IGNORE INTO task_evidence VALUES (?,?,?,?)",
                  (task_id, evidence["event"]["revision"], actor, now)).rowcount:
        domain.audit(db, actor, "care:evidence_attached", task_id)


def discrepancy_tasks(db, actor, items):
    ids = {item["unclear"]["doc"]["id"] for item in items}
    tasks = {task["id"]: task for task in domain.task_views(db, actor)}
    links = {}
    for row in db.execute("SELECT * FROM care_context ORDER BY rowid"):
        task = tasks.get(row["task"])
        if row["discrepancy"] in ids and task and task.get("sourceId") == row["discrepancy"]:
            links.setdefault(row["discrepancy"], []).append({"id": task["id"], "status": task["status"]})
    return links


def summary(db, actor, patient):
    kinds = [kind for kind in domain.KINDS if domain.readable(db, actor, patient, kind)]
    if not kinds:
        raise domain.denied()
    row = db.execute("SELECT profile FROM people WHERE id=?", (patient,)).fetchone()
    if not row:
        raise domain.missing()
    rows = domain.records(db, actor, patient)
    disputes = [item for item in domain.disagreements(db, rows) if not item.get("confirmation")]
    return {
        "patientId": patient, "patient": json.loads(row["profile"])["fullName"],
        "generatedAt": datetime.now(timezone.utc).isoformat(), "partial": len(kinds) < len(domain.KINDS),
        "conditions": sorted({item["event"]["condition"] for item in rows if item["event"]["condition"]}, key=str.casefold),
        "records": [{
            "source": reviewed_source(item), "effectiveDate": item["event"].get("effectiveDate"),
            "medicine": item["event"]["medicine"], "action": item["event"]["action"],
            "target": item["event"].get("target", ""), "observation": item["doc"].get("observation", ""),
            "uncertain": item["event"].get("uncertain", False),
            "followUp": item["doc"].get("followUp", ""),
        } for item in rows],
        "questions": [{
            "prompt": "Ask the clinician to clarify the documented medication change.",
            "sources": [reviewed_source(item["earlier"]), reviewed_source(item["unclear"])],
        } for item in disputes],
    }
