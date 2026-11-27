"""Deterministic projections of reviewed evidence, never of extraction proposals."""


def name(value):
    return " ".join(value.casefold().split())


def chronology(event):
    return event.get("effectiveDate") or event.get("date") or ""


def documented_medications(entries):
    """Project documentary actions by exact name. Absence and reported use cannot stop a medicine."""
    active = {}
    for item in reversed(entries):
        event = item["event"]
        medicine = name(event["medicine"])
        when = chronology(event)
        if not medicine or not when or event.get("uncertain"):
            continue
        action = event["action"]
        if action == "Stop":
            active.pop(medicine, None)
        elif action == "Replace":
            active.pop(name(event.get("target", "")), None)
            active[medicine] = item
        elif action in ("Start", "Continue", "Change"):
            active[medicine] = item
    return list(reversed(active.values()))


def relevant(documented, old):
    condition = name(documented["condition"])
    return name(documented["medicine"]) == name(old["medicine"]) or (
        bool(condition) and condition == name(old["condition"])
    )


def supports_confirmation(disputed, earlier, evidence):
    subject = name(disputed["medicine"])
    previous = name(earlier["medicine"])
    medicine = name(evidence["medicine"])
    if evidence["action"] == "Replace":
        return {medicine, name(evidence["target"])} == {subject, previous}
    return evidence["action"] in ("Start", "Stop") and medicine == subject


def conflicts(entries, confirmations):
    prescriptions = [item for item in entries if item["doc"]["kind"] == "Prescription" and item["event"]["medicine"]]
    resolved = {row["disputed_revision"]: row for row in confirmations}
    by_revision = {item["event"].get("revision"): item for item in prescriptions}
    result = []
    for entry in prescriptions:
        event = entry["event"]
        when = chronology(event)
        tie = next((item for item in prescriptions if item is not entry and when
                    and chronology(item["event"]) == when
                    and name(event["medicine"]) == name(item["event"]["medicine"])
                    and item["event"]["action"] in ("Start", "Continue", "Change", "Replace")), None)
        same_day_conflict = event["action"] == "Stop" and tie
        if not same_day_conflict and event["action"] not in ("Unclear", "Change") and not event.get("uncertain") and when:
            continue
        comparison = [item for item in prescriptions if item is not entry
                      and relevant(event, item["event"])
                      and (not when or not chronology(item["event"]) or chronology(item["event"]) <= when)]
        earlier = tie if same_day_conflict else next((item for item in comparison if item["event"]["action"] in ("Start", "Continue", "Change", "Replace")
                        and not item["event"].get("uncertain")
                        and (event["action"] != "Change" or name(event["medicine"]) != name(item["event"]["medicine"]))), None)
        if not earlier:
            continue
        confirmation = resolved.get(event.get("revision"))
        source = by_revision.get(confirmation["source_revision"]) if confirmation else None
        result.append({"unclear": entry, "earlier": earlier, **({"confirmation": {
            "source": source, "attribution": confirmation["attribution"], "recordedAt": confirmation["recorded_at"]
        }} if source else {})})
    return result
