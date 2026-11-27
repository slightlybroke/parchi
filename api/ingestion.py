import hashlib
import json
import re
import subprocess
import sys
from datetime import date, datetime, timezone
from threading import BoundedSemaphore
from uuid import uuid4

from . import domain
from .storage import encode

MAX_BYTES = 8 * 1024 * 1024
MAX_REQUEST = MAX_BYTES + 64 * 1024
WORKERS = BoundedSemaphore(2)
ERRORS = {
    "corrupt": (422, "This file is empty, malformed or corrupted."),
    "encrypted": (422, "Use a PDF that opens without a password."),
    "unsupported": (415, "Upload a PDF, JPEG or PNG."),
    "pages": (422, "Upload a PDF with 1 to 20 pages."),
    "pixels": (422, "Upload a still image with at most 12 million pixels."),
}


def allowed(db, actor, patient, kind):
    if not domain.manages(db, actor, patient) or not domain.readable(db, actor, patient, kind):
        raise domain.denied()


def analyze(data):
    if not data:
        raise domain.Problem(422, "empty_upload", "Choose a non-empty file.")
    if len(data) > MAX_BYTES:
        raise domain.Problem(413, "upload_too_large", "The file limit is 8 MiB.")
    if not WORKERS.acquire(blocking=False):
        raise domain.Problem(503, "ingestion_busy", "Document processing is busy. Try again.")
    try:
        result = subprocess.run(
            [sys.executable, "-m", "api.extract"], input=data, capture_output=True, timeout=10, check=True
        )
        parsed = json.loads(result.stdout)
    except (subprocess.SubprocessError, ValueError):
        raise domain.Problem(422, "processing_limit", "This file exceeded processing limits. Try a simpler document.") from None
    finally:
        WORKERS.release()
    if error := parsed.get("error"):
        status, message = ERRORS[error]
        raise domain.Problem(status, error, message)
    return parsed


def iso_date(value):
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError:
        return ""


def propose(raw):
    fields = {}
    dates = set()
    patients = set()
    action_line = None
    for page, text in enumerate(raw, 1):
        for line in text.splitlines():
            match = re.match(r"^\s*([\w /-]+):\s*(.{1,500})$", line)
            clause = match.group(2).strip() if match and match.group(1).strip().casefold() == "instructions" else line.strip()
            if re.fullmatch(r"(prescription|lab report|visit note)", line.strip(), re.I):
                fields.setdefault("kind", line.strip())
            if not action_line and not re.search(r"\b(not|never|unclear|unknown|possibly|maybe|consider|if)\b|\?", clause, re.I):
                replacing = re.fullmatch(r"replace ([a-z][a-z '-]{1,65}) with ([a-z][a-z '-]{1,65})", clause, re.I)
                simple = re.fullmatch(r"(start|continue|stop|discontinue) ([a-z][a-z '-]{1,65})", clause, re.I)
                if replacing:
                    action_line = ("replace", replacing[2], replacing[1], page, clause)
                elif simple:
                    action_line = (simple[1].casefold(), simple[2], "", page, clause)
            if not match:
                continue
            label, value = (part.strip() for part in match.groups())
            label = label.casefold()
            if label in {"date", "document date", "encounter date"}:
                dates.add(iso_date(value))
            mapping = {
                "patient": "patientName", "patient name": "patientName", "document type": "kind",
                "facility": "issuer", "clinician": "clinician", "medicine": "medicine",
                "medication": "medicine", "condition": "condition", "strength": "strength",
                "instructions": "instructions", "action": "action", "replaces": "target",
                "effective date": "effectiveDate", "follow-up": "followUp", "observation": "observation",
            }
            key = mapping.get(label)
            if key:
                fields.setdefault(key, value)
                if key == "patientName":
                    patients.add(value)
                if key == "medicine" and "page" not in fields:
                    fields["page"], fields["sourceText"] = page, line.strip()
    if len(dates) == 1 and "" not in dates:
        fields["date"] = next(iter(dates))
    if fields.get("effectiveDate"):
        fields["effectiveDate"] = iso_date(fields["effectiveDate"])
    if action_line:
        action, medicine, target, page, source = action_line
        if not fields.get("medicine") or fields["medicine"].casefold() == medicine.casefold():
            fields.setdefault("action", action)
            fields.setdefault("medicine", medicine)
            if target:
                fields.setdefault("target", target)
            fields["page"], fields["sourceText"] = page, source
    actions = {
        "start": "Start", "initiate": "Start", "continue": "Continue", "change": "Change",
        "revise": "Change", "stop": "Stop", "discontinue": "Stop", "replace": "Replace",
        "reported use": "Reported", "unclear": "Unclear", "unknown": "Unclear",
    }
    written_action = fields.get("action", "").casefold()
    fields["action"] = actions.get(written_action, "Unclear")
    fields["actionDeclaredUnclear"] = written_action in ("unclear", "unknown")
    fields["dateConflict"] = len(dates) > 1 or "" in dates
    fields["patientNames"] = sorted(patients)
    return fields


def present(db, actor, doc):
    row = db.execute("SELECT * FROM ingestion WHERE document=?", (doc["id"],)).fetchone()
    if not row:
        return doc
    proposal = json.loads(row["proposal"])
    profile = json.loads(db.execute("SELECT profile FROM people WHERE id=?", (doc["patientId"],)).fetchone()[0])
    name = proposal.get("patientName", "")
    normalize = lambda value: " ".join(value.casefold().split())
    extracted_names = {normalize(value) for value in proposal.get("patientNames", [name]) if value}
    other_names = {normalize(json.loads(other["profile"])["fullName"]) for other in db.execute(
        "SELECT profile FROM people WHERE id<>?", (doc["patientId"],)
    )}
    result = {**doc, "mediaType": row["media_type"], "pageCount": row["pages"],
              "ingestionStatus": row["status"], "uploadedAt": row["uploaded_at"],
              "rawPages": json.loads(row["raw_pages"]), "proposal": proposal,
              "patientMismatch": bool(extracted_names - {normalize(profile["fullName"])}),
              "differentKnownPatient": bool(extracted_names & other_names),
              "categoryMismatch": bool(proposal.get("kind")
                                       and normalize(proposal["kind"]) != normalize(doc["kind"]))}
    if domain.manages(db, actor, doc["patientId"]):
        draft = db.execute("SELECT detail FROM review_drafts WHERE document=?", (doc["id"],)).fetchone()
        result["draft"] = json.loads(draft["detail"]) if draft else None
    return result


def store(db, storage, actor, patient, kind, data, parsed, key=None, title=None):
    allowed(db, actor, patient, kind)
    digest = hashlib.sha256(data).hexdigest()
    duplicate = db.execute("SELECT document FROM ingestion WHERE patient=? AND digest=?", (patient, digest)).fetchone()
    if duplicate:
        existing = domain.document(db, actor, duplicate["document"])
        if existing["kind"] != kind:
            raise domain.conflict()
        return {"id": existing["id"], "duplicate": True}
    key = key or uuid4().hex
    original = storage.uploaded_path(key)
    raw = parsed["raw"]
    proposal = propose(raw)
    record = {"id": key, "patientId": patient, "kind": kind, "title": title or f"Uploaded {kind.lower()}",
              "date": "", "issuer": "", "mediaType": parsed["mediaType"]}
    db.execute("INSERT INTO documents VALUES (?,?,?,?)", (key, patient, kind, encode(record)))
    db.execute("INSERT INTO ingestion VALUES (?,?,?,?,?,?,?,?,?,?)", (
        key, patient, digest, parsed["mediaType"], len(data), datetime.now(timezone.utc).isoformat(),
        "extracted" if any(raw) else "manual", parsed["pages"], encode(raw), encode(proposal),
    ))
    domain.audit(db, actor, "document:ingested", key)
    if original.exists():
        if hashlib.sha256(original.read_bytes()).hexdigest() != digest:
            raise domain.conflict()
    else:
        storage.write_upload(key, data)
    return {"id": key, "duplicate": False}
