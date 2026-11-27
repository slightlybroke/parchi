"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { AskResult } from "./demo";
import { actors, dateLabel, type ActorId } from "./fixtures";
import { Notice, RecordLink } from "./ui";
import type { VoiceLanguage } from "./voice";
import { useDemo } from "./workspace";

type Draft = Extract<AskResult, { type: "task-draft" }>["draft"];

export function CareDraftCard({ draft }: { draft: Draft }) {
  const { state, dispatch } = useDemo();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const records = state.documents.filter((doc) => doc.patientId === draft.patientId &&
    state.events.some((event) => event.documentId === doc.id));
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed || saving) return;
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    try {
      const result = await dispatch({ type: "draft", patientId: draft.patientId,
        title: String(fields.get("title")), assignee: fields.get("assignee") as ActorId,
        due: String(fields.get("due")), sourceId: draft.discrepancyId ?? (String(fields.get("source")) || undefined),
        discrepancyId: draft.discrepancyId });
      if (result?.id) {
        await dispatch({ type: "patient", patient: draft.patientId });
        router.push(`/care/${result.id}`);
      }
    } finally {
      setSaving(false);
    }
  }
  return <form className="panel form-stack answer-panel" onSubmit={save}>
    <h2>Review care draft</h2>
    <p>For {state.family[draft.patientId].name}. {draft.consent}</p>
    <label>Responsibility<input name="title" defaultValue={draft.title} maxLength={100} required /></label>
    <div className="form-columns">
      <label>Proposed assignee<select name="assignee" required defaultValue={draft.assignee ?? ""}>
        {!draft.assignee && <option value="" disabled>Choose a caregiver</option>}
        {actors.map((actor) => <option key={actor} value={actor}>{state.family[actor].name}</option>)}
      </select></label>
      <label>Due date (optional)<input type="date" name="due" defaultValue={draft.due ?? ""} /></label>
    </div>
    {!draft.discrepancyId && <label>Source record (optional)<select name="source" defaultValue={draft.source?.id ?? ""}>
      <option value="">No source selected</option>
      {records.map((doc) => <option key={doc.id} value={doc.id}>{doc.title} · {dateLabel(doc.date)}</option>)}
    </select></label>}
    {draft.source && <Link className="text-link" href={`/vault/${draft.source.id}#original`}>Open suggested source</Link>}
    <label className="check-line"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I checked the patient, recipient and responsibility.</label>
    <button className="button primary" type="submit" disabled={!confirmed || saving}>Save care draft</button>
    <p>Assignment and caregiver acceptance are separate steps in Care.</p>
  </form>;
}

export function Comparison({ result }: { result: Extract<AskResult, { type: "comparison" }> }) {
  return <div className="answer-stack">
    {result.unresolved && <Notice tone="warning" title="Unresolved medication discrepancy">The two sources leave a medication change unclear.</Notice>}
    <div className="home-bottom comparison-grid">{result.records.map(({ doc, event }, index) =>
      <section className="panel" key={doc.id}>
        <h2>{index === 0 ? "Earlier record" : "Later record"}</h2>
        <p>{[event.medicine, event.action, event.strength].filter(Boolean).join(" · ")}</p>
        {event.instructions && <p>{event.instructions}</p>}
        {event.action === "Replace" && event.target && <p>Explicitly replaces {event.target}</p>}
        <RecordLink doc={doc} />
      </section>)}
    </div>
    <p>These are documented entries. A date difference alone cannot establish a change in treatment.</p>
  </div>;
}

export function sourceIds(result: AskResult) {
  if ("record" in result) return [result.record.doc.id];
  if ("records" in result) return result.records.map(({ doc }) => doc.id);
  if ("draft" in result && result.draft.source) return [result.draft.source.id];
  return [];
}

export function spokenSummary(result: AskResult, language: VoiceLanguage) {
  const hi = language === "hi-IN";
  if (result.type === "conflict" || result.type === "uncertain" || (result.type === "comparison" && result.unresolved)) {
    return hi ? "दस्तावेज़ों में बदलाव स्पष्ट नहीं है। वर्तमान इलाज की पुष्टि नहीं हो सकी।" :
      "The source records leave the change unclear. Current treatment could not be established.";
  }
  if (result.type === "comparison" || result.type === "history") {
    return hi ? `स्क्रीन पर ${result.records.length} समीक्षा किए गए दस्तावेज़ हैं। वर्तमान इलाज की पुष्टि नहीं हो सकी।` :
      `There are ${result.records.length} reviewed source records on screen. Current treatment could not be established.`;
  }
  if (result.type === "lab" && result.record.doc.observation) {
    return hi ? `दस्तावेज़ में दर्ज अवलोकन। ${result.record.doc.observation}` : `Documented observation. ${result.record.doc.observation}`;
  }
  if (result.type === "follow-up" && result.record.doc.followUp) {
    return hi ? `दस्तावेज़ में दर्ज अगली मुलाकात। ${result.record.doc.followUp}` : `Documented follow-up. ${result.record.doc.followUp}`;
  }
  if (result.type === "prescription" || result.type === "original") {
    const medicine = result.record.event.medicine;
    return hi ? `स्क्रीन पर समीक्षा किया गया दस्तावेज़ है। ${medicine ? `दर्ज दवा: ${medicine}। ` : ""}वर्तमान इलाज की पुष्टि नहीं हो सकी।` :
      `A reviewed source is linked on screen. ${medicine ? `Documented medicine: ${medicine}. ` : ""}Current treatment could not be established.`;
  }
  return "";
}
