"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { handoverApi } from "./api";
import type { Handover, ReviewedSource } from "./demo";
import { dateLabel, type CareTask } from "./fixtures";
import { Empty, Notice } from "./ui";
import { useDemo } from "./workspace";

export function SourceReference({ source }: { source: ReviewedSource }) {
  return <Link className="text-link" href={`/vault/${source.id}#original`}>{source.title} · {dateLabel(source.date)} · page {source.page}</Link>;
}

export function PacketContents({ packet }: { packet: Handover }) {
  const { state, dispatch } = useDemo();
  const router = useRouter();
  return <>
    {packet.accessRequired && <Notice title="Patient approval needed" tone="denied">
      <p>Request the appropriate record access in Circle. Assignment does not give access to medical records.</p>
      <button className="text-link" type="button" onClick={async () => {
        await dispatch({ type: "patient", patient: packet.task.patientId });
        router.push("/circle");
      }}>Request record access in Circle</button>
    </Notice>}
    {packet.sources.map((source) => <SourceReference key={source.id} source={source} />)}
    {packet.observation && <div><h3>Recent reviewed observation</h3><p>{packet.observation.value}</p><SourceReference source={packet.observation.source} /></div>}
    {packet.discrepancy && <Notice title={packet.discrepancy.status === "Unresolved" ? "Unresolved medication discrepancy" : packet.discrepancy.status}
      tone={packet.discrepancy.status === "Unresolved" ? "warning" : "neutral"}>
      {packet.discrepancy.status === "Unresolved" && <p>Ask the clinician to clarify the documented change. Task completion records the handover outcome.</p>}
      <div>{packet.discrepancy.sources.map((source) => <div key={source.id}><SourceReference source={source} /></div>)}</div>
      {packet.discrepancy.confirmation && <div><p>Recorded clinician source</p><SourceReference source={packet.discrepancy.confirmation} /></div>}
      <button className="text-link" type="button" onClick={async () => {
        await dispatch({ type: "patient", patient: packet.task.patientId });
        router.push("/memory");
      }}>Open Memory and compare the sources</button>
    </Notice>}
    {packet.attachments.length > 0 && <div><h3>Supporting evidence</h3><ul className="packet-sources">
      {packet.attachments.map((item) => <li key={item.revision}><SourceReference source={item.source} />
        <p>Linked by {state.family[item.actor].name} · {dateLabel(item.attachedAt)}{item.superseded ? " · review has a newer revision" : ""}</p></li>)}
    </ul></div>}
    {!packet.accessRequired && !packet.sources.length && !packet.observation && !packet.discrepancy && !packet.attachments.length &&
      <Empty title="No reviewed evidence is linked">The task details and history remain available here.</Empty>}
  </>;
}

export function HandoverPanel({ task }: { task: CareTask }) {
  const { state, dispatch } = useDemo();
  const [packet, setPacket] = useState<Handover>();
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    handoverApi(task.id, controller.signal).then((data) => {
      if (!controller.signal.aborted) { setPacket(data); setFailed(false); }
    }).catch(() => {
      if (!controller.signal.aborted) { setPacket(undefined); setFailed(true); }
    });
    return () => controller.abort();
  }, [task, reload]);
  async function attach(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const sourceId = String(new FormData(form).get("source"));
    setSaving(true);
    try {
      if (await dispatch({ type: "attach", taskId: task.id, sourceId })) form.reset();
    } finally {
      setSaving(false);
    }
  }
  const linked = new Set([task.sourceId, ...packet?.discrepancy?.sources.map((source) => source.id) ?? []]);
  const candidates = state.documents.filter((doc) => doc.patientId === task.patientId && !linked.has(doc.id) &&
    state.events.some((event) => event.documentId === doc.id && event.revision > 0 &&
      !packet?.attachments.some((item) => item.revision === event.revision)));
  return <section className="panel form-stack">
    <h2>Handover packet</h2>
    <p>Assigned by {state.family[task.creator].name} for {state.family[task.patientId].name}. Intended caregiver: {state.family[task.assignee].name}.</p>
    {failed ? <Notice title="Handover unavailable" tone="denied"><button className="text-link" onClick={() => setReload(reload + 1)}>Retry handover</button></Notice> :
      packet ? <PacketContents packet={packet} /> : <p role="status">Loading authorized evidence…</p>}
    {packet?.canAttach && (candidates.length ? <form className="form-stack" onSubmit={attach}>
      <label>Reviewed supporting record<select name="source" required defaultValue=""><option value="" disabled>Choose a reviewed record</option>
        {candidates.map((doc) => <option key={doc.id} value={doc.id}>{doc.title} · {dateLabel(doc.date)}</option>)}
      </select></label>
      <p>Linking evidence preserves provenance. A separate clinician-source confirmation is required to close the discrepancy.</p>
      <button type="submit" className="button secondary" disabled={saving}>Link reviewed evidence</button>
    </form> : <p>Upload supporting evidence in Vault and have an authorized reviewer confirm it before linking.</p>)}
  </section>;
}
