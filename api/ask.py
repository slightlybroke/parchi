"""Bounded intent and relationship resolution over the authorized Phase 3 views."""
import json
import re
import unicodedata
from datetime import date

from . import care, domain, temporal

ALIASES = {
    "father": ("papa", "father", "dad", "pitaji", "पापा", "पिता", "पिताजी"),
    "mother": ("mumma", "mummy", "mother", "mom", "maa", "ammi", "मम्मी", "माँ", "मां", "माता"),
    "brother": ("brother", "bhai", "bhaiya", "भाई", "भैया"),
    "sister": ("sister", "behen", "didi", "बहन", "दीदी"),
    "son": ("son", "beta", "बेटा", "बेटे"),
    "daughter": ("daughter", "beti", "बेटी"),
}
PHRASES = {
    "compare": ("compare", "difference", "what changed", "kya change", "kya badla", "dono", "दोनों", "क्या बदला", "तुलना"),
    "previous": ("previous", "older", "prior", "purani", "purana", "pichli", "pichhla", "पुरानी", "पुराना", "पिछली", "पिछला"),
    "original": ("original", "source", "download", "मूल", "असली"),
    "prescription": ("prescription", "prescriptions", "parchi", "parchee", "purchi", "पर्ची", "पर्चा", "प्रिस्क्रिप्शन"),
    "history": ("history", "historical", "changes", "इतिहास"),
    "medication": ("medicine", "medicines", "medication", "medications", "dawai", "dawa", "davai", "दवा", "दवाई", "दवाइयां"),
    "conflict": ("unresolved", "discrepancy", "conflict", "unclear change", "स्पष्ट नहीं", "अस्पष्ट", "confusion"),
    "lab": ("lab", "blood", "observation", "lab report", "blood report", "रिपोर्ट", "जांच", "जाँच", "test report"),
    "follow_up": ("follow up", "followup", "फॉलो अप", "अगली मुलाकात"),
    "task": ("task", "handover", "responsibility", "काम", "जिम्मेदारी", "bolo", "बोलो", "ask my", "remind"),
}


def normalize(text):
    text = unicodedata.normalize("NFKC", text).casefold()
    return " ".join("".join(
        "" if char in "’'" else " " if unicodedata.category(char)[0] in "PS" else char
        for char in text
    ).split())


def has(text, phrases):
    return any(f" {item} " in f" {text} " for item in phrases)


def references(db, actor, text, kinship):
    matches = set()
    unresolved = False
    pairs = kinship.get(actor, {})
    for role, aliases in ALIASES.items():
        if has(text, aliases) or has(text, tuple(alias + "s" for alias in aliases if alias.isascii())):
            relatives = {person for person, relation in pairs.items() if role == relation}
            if relatives:
                matches.update(relatives)
            else:
                unresolved = True
    for row in db.execute("SELECT id,profile FROM people"):
        profile = json.loads(row["profile"])
        names = [normalize(profile["fullName"])]
        if not any(profile["name"].casefold() in aliases for aliases in ALIASES.values()):
            nick = normalize(profile["name"])
            names.extend((nick, nick + "s"))
        if has(text, names):
            matches.add(row["id"])
    for row in db.execute("SELECT patient,label FROM relationships WHERE actor=? AND label<>''", (actor,)):
        alias = normalize(row["label"])
        if alias and has(text, (alias, alias + "s")):
            matches.add(row["patient"])
    if has(text, ("my own", "mera", "meri", "मेरी", "मेरा")):
        matches.add(actor)
    return matches, unresolved


def clarification(message):
    return {"type": "clarify", "message": message}


def visit_summary_request(text):
    return has(text, ("doctor visit summary", "visit summary", "prepare for doctor", "doctor summary", "डॉक्टर सारांश")) or (
        has(text, ("doctor", "clinician", "डॉक्टर")) and has(text, ("history", "medical history", "इतिहास"))
        and has(text, ("ready", "prepare", "dikhane", "दिखाने", "तैयार"))
    )


def appointment_handover(db, actor, intent, kinship):
    caregivers, unclear_caregiver = references(db, actor, intent[1], kinship)
    patients, unclear_patient = references(db, actor, intent[2], kinship)
    if unclear_caregiver or unclear_patient or len(caregivers) != 1 or len(patients) != 1:
        return clarification("Name one caregiver and the family member whose appointment you mean.")
    assignee, patient = next(iter(caregivers)), next(iter(patients))
    eligible = [
        task for task in domain.task_views(db, actor) if task["assignee"] == assignee
        and task["patientId"] == patient and task["status"] in ("Assigned", "Accepted")
        and has(normalize(task["title"]), ("appointment", "visit", "follow up"))
    ]
    if len(eligible) > 1:
        return clarification("More than one appointment task matches. Open Care to choose the handover.")
    if not eligible:
        return {"type": "empty"}
    return {"type": "handover-preview", "handover": care.handover(db, actor, eligible[0]["id"])}


def open_disputes(db, actor, patient):
    rows = [item for item in domain.records(db, actor, patient) if item["doc"]["kind"] == "Prescription"]
    return [item for item in domain.disagreements(db, rows) if not item.get("confirmation")]


def clarification_draft(db, actor, patient, context):
    if not domain.manages(db, actor, patient) or not domain.readable(db, actor, patient, "Prescription"):
        return {"type": "restricted"}
    disputes = open_disputes(db, actor, patient)
    if context and context["source"]:
        ids = {context["source"], context["focus"]}
        related = [item for item in disputes if item["unclear"]["doc"]["id"] in ids]
        disputes = related or disputes
    if len(disputes) != 1:
        return clarification("Open the unresolved change in Memory to choose the clarification task source.")
    source = disputes[0]["unclear"]["doc"]
    return {"type": "task-draft", "draft": {
        "patientId": patient, "assignee": None, "title": "Obtain clarification from the clinician",
        "due": None, "source": source, "discrepancyId": source["id"], "confirmation": "required",
        "consent": "The caregiver needs patient-granted access to open the source.",
    }}


def care_draft(db, actor, selection, text, raw, kinship):
    # Only the leading assignment phrase names an assignee. Other person references name the patient.
    assignment = re.search(r"^(.{1,65}?) (?:ko|को) (.+)$", text)
    if not assignment:
        assignment = re.search(r"^(?:ask|remind|assign to) (.{1,65}?) (?:to|ke liye) (.+)$", text)
    if not assignment:
        return clarification("Say who should do the task, for whom, and what they should do. For example, “Ask my brother to collect Papa’s medicines.”")
    recipients, unclear = references(db, actor, assignment[1], kinship)
    patients, unclear_patient = references(db, actor, assignment[2], kinship)
    if unclear or unclear_patient or len(recipients) != 1 or len(patients) > 1:
        return clarification("Choose one caregiver and one family member for the care draft.")
    assignee = next(iter(recipients))
    patient = next(iter(patients), selection)
    if not domain.manages(db, actor, patient):
        return {"type": "restricted"}
    if not db.execute("SELECT 1 FROM actors WHERE id=?", (assignee,)).fetchone():
        return clarification("Choose a caregiver who can accept tasks in this demo.")
    responsibility = assignment[2]
    actions = (
        (("collect", "pick up", "lane", "lana", "laane", "lene", "लेने", "लाने"), "Collect the medicines"),
        (("clarify", "clarification", "confirm", "puchho", "poochho", "puchne", "poochne", "पूछो", "पूछने", "पुष्टि"), "Obtain clarification from the clinician"),
        (("book", "schedule", "appointment", "appointment book", "अपॉइंटमेंट"), "Arrange a follow-up appointment"),
    )
    matching_actions = [title for terms, title in actions if has(responsibility, terms)]
    if len(matching_actions) != 1:
        return clarification("Say whether the caregiver should collect medicines, arrange a follow-up, or obtain clinician clarification.")
    title = matching_actions[0]
    due = None
    supplied = re.findall(r"\b\d{4}-\d{2}-\d{2}\b", raw)
    if len(supplied) > 1:
        return clarification("Which date should the care task be due?")
    if supplied:
        try:
            due = date.fromisoformat(supplied[0]).isoformat()
        except ValueError:
            return clarification("Use a valid due date in YYYY-MM-DD format.")
    elif has(responsibility, ("tomorrow", "today", "kal", "aaj", "कल", "आज")):
        return clarification("Say the exact due date, or leave it blank and set it in the draft.")
    source = None
    discrepancy_id = None
    if domain.readable(db, actor, patient, "Prescription"):
        items = [item for item in domain.records(db, actor, patient) if item["doc"]["kind"] == "Prescription"]
        disputes = [item for item in domain.disagreements(db, items) if not item.get("confirmation")]
        if title == "Obtain clarification from the clinician" and len(disputes) == 1:
            source = disputes[0]["unclear"]["doc"]
            discrepancy_id = source["id"]
        elif len(items) == 1:
            source = items[0]["doc"]
    return {"type": "task-draft", "draft": {
        "patientId": patient, "assignee": assignee, "title": title, "due": due, "source": source,
        "confirmation": "required", "consent": "Source access is checked separately from assignment.",
        **({"discrepancyId": discrepancy_id} if discrepancy_id else {}),
    }}


def ask(db, actor, session, selected, question, kinship):
    text = normalize(question)
    if not db.execute("SELECT 1 FROM people WHERE id=?", (selected,)).fetchone():
        return clarification("Choose a family member.")
    if has(text, ("what should", "which should", "diagnose", "dosage advice", "how much should", "क्या लेना चाहिए", "kitni leni chahiye")) or (
        has(text, ("should", "recommend", "prescribe")) and has(text, ("take", "start", "stop", "dose", "medicine", "medication"))
    ):
        return {"type": "unsupported"}
    intents = {key for key, phrases in PHRASES.items() if has(text, phrases)}
    appointment = re.fullmatch(r"what (?:does|should) (.+?) (?:need for|bring to) (.+)", text)
    if appointment:
        return appointment_handover(db, actor, appointment, kinship)
    context = db.execute("SELECT * FROM ask_context WHERE session=? AND selection=?", (session, selected)).fetchone()
    if visit_summary_request(text):
        people, unclear = references(db, actor, text, kinship)
        if unclear or len(people) > 1:
            return clarification("Choose one family member for the doctor visit summary.")
        patient = next(iter(people), context["patient"] if context else selected)
        if not any(domain.readable(db, actor, patient, kind) for kind in domain.KINDS):
            return {"type": "restricted"}
        return {"type": "doctor-summary", "summary": care.summary(db, actor, patient)}
    if text.startswith(("doctor se ", "डॉक्टर से ", "clinician se ")) and has(
        text, ("confirm", "clarify", "puchho", "पूछो", "पुष्टि")
    ):
        people, unclear = references(db, actor, text, kinship)
        if unclear or len(people) > 1:
            return clarification("Choose one family member for the clarification task.")
        patient = next(iter(people), context["patient"] if context else selected)
        return clarification_draft(db, actor, patient, context if context and context["patient"] == patient else None)
    if "task" in intents:
        if text.startswith(("draft a care task", "draft a task")):
            people, unclear = references(db, actor, text, kinship)
            if unclear or len(people) > 1 or (people and selected not in people):
                return clarification("Select the care recipient before opening an empty task draft.")
            return {"type": "task" if domain.manages(db, actor, selected) else "restricted"}
        return care_draft(db, actor, selected, text, question, kinship)
    patients, unclear = references(db, actor, text, kinship)
    if unclear or len(patients) > 1:
        return clarification("Which family member’s records should I use? Select one person or say their full name.")
    follow = bool(intents & {"compare", "previous", "original"})
    patient = next(iter(patients), context["patient"] if follow and context else selected)
    if context and context["patient"] != patient:
        context = None
    if not intents and not has(text, ("bp", "बीपी", "blood pressure")):
        return {"type": "unsupported"}
    kind = "Lab report" if "lab" in intents else context["kind"] if follow and context and "prescription" not in intents else "Prescription"
    condition = "bp" if has(text, ("bp", "b p", "बीपी", "बी पी", "blood pressure")) else context["condition"] if follow and context else ""
    if not domain.readable(db, actor, patient, kind):
        db.execute("DELETE FROM ask_context WHERE session=?", (session,))
        return {"type": "restricted"}
    if follow and not patients and not context and not (intents & {"prescription", "lab"}):
        return clarification("Find a prescription or lab report first, or name the person and record you want.")
    items = [item for item in domain.records(db, actor, patient) if item["doc"]["kind"] == kind
             and (not condition or item["event"]["condition"].casefold() == condition)]
    named = re.search(r"\b(?:medicine|medication) ([a-z0-9])\b", text)
    if named:
        name = "medicine " + named[1]
        items = [item for item in items if temporal.name(item["event"]["medicine"]) == name
                 or temporal.name(item["event"].get("target", "")) == name]
    elif has(text, ("unknown medicine", "unknown medication")):
        return {"type": "empty"}
    if "follow_up" in intents:
        items = [item for item in items if item["doc"].get("followUp")]
    if not items:
        return {"type": "empty"}
    dated = sorted(items, key=lambda item: item["event"].get("date") or "", reverse=True)
    anchor = dated[0]
    if follow and context and context["kind"] == kind and context["source"]:
        anchor = next((item for item in dated if item["doc"]["id"] == context["source"]), None)
        if not anchor:
            return clarification("Find the relevant reviewed record again before comparing sources.")
    def remember(focus):
        db.execute("""INSERT INTO ask_context VALUES (?,?,?,?,?,?,?)
                      ON CONFLICT(session) DO UPDATE SET selection=excluded.selection,patient=excluded.patient,
                      kind=excluded.kind,condition=excluded.condition,source=excluded.source,focus=excluded.focus""",
                   (session, selected, patient, kind, condition, anchor["doc"]["id"], focus["doc"]["id"]))
    if intents & {"previous", "compare"}:
        index = dated.index(anchor)
        candidates = dated[index:index + 2]
        if len(candidates) < 2:
            return {"type": "empty"}
        dates = [item["event"].get("date") for item in candidates]
        if not all(dates) or dates[0] == dates[1] or sum(item["event"].get("date") == dates[1] for item in dated) > 1:
            return clarification("Several records share a date or have no date. Open Memory to choose the two sources.")
        if "compare" in intents:
            conflicts = domain.disagreements(db, items)
            pair = {item["doc"]["id"] for item in candidates}
            remember(anchor)
            return {"type": "comparison", "records": list(reversed(candidates)),
                    "unresolved": any(not item.get("confirmation") and item["unclear"]["doc"]["id"] in pair for item in conflicts)}
        remember(candidates[1])
        return {"type": "lab" if kind == "Lab report" else "prescription", "record": candidates[1]}
    if "original" in intents:
        if not context and len(dated) > 1 and dated[0]["event"]["date"] == dated[1]["event"]["date"]:
            return clarification("Several source documents have the same date. Choose a document in Vault.")
        focus = next((item for item in dated if context and item["doc"]["id"] == context["focus"]), anchor)
        remember(focus)
        return {"type": "original", "record": focus}
    conflicts = [item for item in domain.disagreements(db, items) if not item.get("confirmation")] if kind == "Prescription" else []
    if conflicts:
        remember(conflicts[0]["unclear"])
        return {"type": "conflict", "records": [conflicts[0]["unclear"], conflicts[0]["earlier"]]}
    if "conflict" in intents:
        return {"type": "empty"}
    if "history" in intents:
        remember(anchor)
        return {"type": "history", "records": items}
    if "follow_up" in intents:
        remember(anchor)
        return {"type": "follow-up", "record": anchor}
    if kind == "Lab report":
        remember(anchor)
        return {"type": "lab", "record": anchor}
    if "prescription" in intents and len(dated) > 1 and dated[0]["event"]["date"] == dated[1]["event"]["date"]:
        return clarification("Multiple prescriptions share that date. Open Vault to choose the source.")
    if any(not temporal.chronology(item["event"]) for item in items):
        remember(anchor)
        return {"type": "uncertain", "records": items[:5]}
    if "prescription" not in intents:
        active = temporal.documented_medications(items)
        if len(active) > 1:
            remember(anchor)
            return {"type": "history", "records": active}
        if not active and items[0]["event"]["action"] in ("Unclear", "Reported"):
            remember(anchor)
            return {"type": "uncertain", "records": items[:5]}
        anchor = active[0] if active else items[0]
    remember(anchor)
    return {"type": "prescription", "record": anchor}
