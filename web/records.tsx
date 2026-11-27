"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, FilePlus2, FolderOpen, Search, Upload } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { originalApi } from "./api";
import { canManage, canRead, discrepancy, reviewedRecords } from "./demo";
import { dateLabel, family, kinds, medicationActions, samples, type Document, type Kind, type MedicationAction } from "./fixtures";
import { Empty, Notice, PageTitle, RecordLink, Status } from "./ui";
import { PatientPicker, useDemo } from "./workspace";

function RecordsTabs({ section }: { section: "vault" | "memory" }) {
  return <nav className="record-tabs" aria-label="Records views">
    <Link href="/vault" aria-current={section === "vault" ? "page" : undefined}>Vault</Link>
    <Link href="/memory" aria-current={section === "memory" ? "page" : undefined}>Memory</Link>
  </nav>;
}

export function Vault() {
  const { state, dispatch } = useDemo();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<Kind | "all">("all");
  const [order, setOrder] = useState("newest");
  const [adding, setAdding] = useState(false);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const allowed = canManage(state, state.patient);
  const records = state.documents.filter((doc) => doc.patientId === state.patient &&
    (kind === "all" || doc.kind === kind) &&
    `${doc.title} ${doc.kind} ${doc.issuer} ${doc.date}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((one, two) => order === "newest" ? two.date.localeCompare(one.date) : one.date.localeCompare(two.date));

  async function selectSample(sample: { id: string }) {
    if (await dispatch({ type: "add", sample: sample.id })) router.push(`/vault/${sample.id}/review`);
  }
  return <>
    <PageTitle title="Parchi Vault" description="Find the originals behind your family’s health history."
      action={allowed && <button type="button" className="button primary" aria-expanded={adding} onClick={() => setAdding(!adding)}><FilePlus2 size={18} /> Add record</button>} />
    <RecordsTabs section="vault" />
    {allowed && adding && <section className="panel add-panel" aria-label="Add a fictional record">
      <h2>Add a fictional record</h2>
      <p>Select a sample for the demo. File selection only checks the filename and size locally. Use fictional files.</p>
      <label className="upload-field"><Upload size={20} /><span>{fileName || "Choose a fictional PDF or image"}</span>
        <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const valid = /\.(pdf|png|jpe?g)$/i.test(file.name) && file.size > 0 && file.size <= 10 * 1024 * 1024;
          setFileName(valid ? file.name : "");
          setError(valid ? "" : "Choose a non-empty PDF, PNG or JPEG up to 10 MB.");
        }} />
      </label>
      {error && <p className="error-text" role="alert">{error}</p>}
      {fileName && <p role="status">File selected locally. Choose a sample below to simulate review.</p>}
      {state.patient === "papa" ? <div className="action-row">{samples.map((sample) => {
        const exists = state.documents.some((doc) => doc.id === sample.id);
        return <button className="button secondary" type="button" key={sample.id} onClick={() => exists ?
          router.push(`/vault/${sample.id}`) : selectSample(sample)}>{exists ? "Open" : "Use"} {dateLabel(sample.date).replace(" 2026", "")} sample</button>;
      })}</div> : <p>The demo prescription samples belong to Papa. Select Papa to use them.</p>}
    </section>}
    <div className="filter-row">
      <label className="search-field"><Search size={19} /><span className="sr-only">Search records</span><input placeholder="Search records" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <PatientPicker />
      <label><span className="sr-only">Record type</span><select className="field-control" value={kind} onChange={(event) => setKind(event.target.value as Kind | "all")}><option value="all">All types</option>{kinds.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label><span className="sr-only">Date order</span><select className="field-control" value={order} onChange={(event) => setOrder(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
    </div>
    {records.length ? <div className="row-list">{records.map((doc) => <RecordLink key={doc.id} doc={doc} reviewed={state.events.some((event) => event.documentId === doc.id)} />)}</div> :
      kinds.some((item) => canRead(state, state.patient, item)) ?
        <Empty title={search || kind !== "all" ? "No matching records" : "Add your first health record"}>Try a different filter or add a fictional sample.</Empty> :
        <Notice tone="denied" title="Access restricted">Ask the patient to share a record category in <Link href="/circle">Circle</Link>.</Notice>}
  </>;
}

function DocumentPaper({ doc }: { doc: Document }) {
  const [original, setOriginal] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    originalApi(doc.id, controller.signal).then(setOriginal).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [doc.id]);
  return <article className="document-paper" id="original">
    <header><span className="document-emblem"><FolderOpen size={22} /></span><div><strong>{doc.issuer}</strong><small>Fictional source · Page 1</small></div></header>
    <h2>{doc.kind}</h2>
    <dl><div><dt>Patient</dt><dd>{family[doc.patientId].fullName}</dd></div><div><dt>Record date</dt><dd>{dateLabel(doc.date)}</dd></div></dl>
    {failed ? <p role="alert">Original unavailable. Reload this page to try again.</p> :
      original === undefined ? <p role="status">Opening original…</p> : <p>{original}</p>}
    <footer>Fictional demonstration record</footer>
  </article>;
}

function ReviewForm({ doc }: { doc: Document }) {
  const { dispatch } = useDemo();
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed) return;
    const data = new FormData(event.currentTarget);
    const result = await dispatch({ type: "review", confirmed: true,
      documentId: doc.id, date: String(data.get("date")),
      medicine: String(data.get("medicine")).trim(), condition: String(data.get("condition")).trim(),
      action: data.get("action") as MedicationAction,
    });
    if (result) {
      await dispatch({ type: "patient", patient: doc.patientId });
      router.push("/memory");
    }
  }
  return <form className="panel form-stack review-form" onSubmit={submit}>
    <div><h2>Proposed fields</h2><p>Simulated extraction from the fictional source.</p></div>
    {doc.uncertain && <Notice tone="warning" title="Unclear medication change">The source does not say whether an earlier medicine stops. Keep the action unclear if the record cannot confirm it.</Notice>}
    <label>Patient<input value={family[doc.patientId].fullName} readOnly /></label>
    <label>Encounter date<input type="date" name="date" defaultValue={doc.date} required /></label>
    <div className="form-columns"><label>Medicine<input name="medicine" defaultValue={doc.medicine} required /></label><label>Condition<input name="condition" defaultValue={doc.condition} required /></label></div>
    <label>Documented action<select name="action" defaultValue={doc.action}>{medicationActions.map((action) => <option key={action}>{action}</option>)}</select></label>
    <label className="check-line"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I checked the patient, date and fields against the source.</label>
    <button className="button primary" type="submit" disabled={!confirmed}>Confirm reviewed facts</button>
  </form>;
}
export function DocumentScreen({ id, review }: { id: string; review: boolean }) {
  const { state } = useDemo();
  const doc = state.documents.find((item) => item.id === id);
  const reviewed = state.events.findLast((event) => event.documentId === id);
  return <>
    <Link className="text-link back-link" href="/vault"><ArrowLeft size={16} /> Back to Vault</Link>
    {!doc ? <><PageTitle title="Document" description="Original record preview" /><Notice tone="denied" title="Record unavailable">This record may be missing or outside your current demo access.</Notice></> :
      <>
        <PageTitle title={review ? "Review document" : doc.title} description={`${family[doc.patientId].name} · ${doc.kind} · ${dateLabel(doc.date)}`}
          action={!reviewed && !review && canManage(state, doc.patientId) && <Link href={`/vault/${doc.id}/review`} className="button primary">Review record <ArrowUpRight size={16} /></Link>} />
        <div className="document-layout">
          <DocumentPaper doc={doc} />
          {review && canManage(state, doc.patientId) && !reviewed ? <ReviewForm key={doc.id} doc={doc} /> :
            <section className="panel document-summary"><Status tone={reviewed ? "good" : "warning"}>{reviewed ? "Reviewed" : "Needs review"}</Status><h2>Record details</h2>
              {reviewed ? <><p>Reviewed by {family[reviewed.reviewer].name}. {reviewed.medicine && `${reviewed.medicine} · ${reviewed.action}`}</p><Link className="text-link" href="/memory">Open health timeline <ArrowUpRight size={16} /></Link></> :
                <p>Review the original before these fields appear in the timeline.</p>}
            </section>}
        </div>
      </>}
  </>;
}

export function Memory() {
  const { state } = useDemo();
  const [medicationOnly, setMedicationOnly] = useState(false);
  const records = reviewedRecords(state, state.patient);
  const conflict = discrepancy(state, state.patient);
  const filtered = medicationOnly ? records.filter(({ doc }) => doc.kind === "Prescription") : records;
  return <>
    <PageTitle title="Parchi Memory" description="A dated history of reviewed records and medication changes." action={<PatientPicker />} />
    <RecordsTabs section="memory" />
    {conflict && <Notice tone="warning" title="Unresolved medication discrepancy">
      <p>The newer record mentions {conflict.unclear.event.medicine} and leaves the change unclear. Ask the prescribing clinician or pharmacist to confirm.</p>
      <div className="action-row"><Link href={`/vault/${conflict.earlier.doc.id}`}>Earlier source</Link><Link href={`/vault/${conflict.unclear.doc.id}`}>Newer source</Link></div>
    </Notice>}
    <div className="filter-row"><button type="button" className="button secondary" aria-pressed={!medicationOnly} onClick={() => setMedicationOnly(false)}>All events</button>
      <button type="button" className="button secondary" aria-pressed={medicationOnly} onClick={() => setMedicationOnly(true)}>Medication changes</button></div>
    {filtered.length ? <ol className="timeline">{filtered.map(({ doc, event }) => <li key={doc.id}>
      <time dateTime={event.date}>{dateLabel(event.date)}</time>
      <div><h2>{event.medicine || doc.title}</h2><p>{event.medicine ? `${event.action} · ${event.condition}` : doc.kind}</p><Link href={`/vault/${doc.id}#original`} className="text-link">Page {event.page} · {doc.title} <ArrowUpRight size={15} /></Link></div>
      <Status tone={event.action === "Unclear" && event.medicine ? "warning" : "good"}>{event.action === "Unclear" && event.medicine ? "Unclear" : "Reviewed"}</Status>
    </li>)}</ol> : kinds.some((kind) => canRead(state, state.patient, kind)) ? <Empty title="No reviewed events here yet">Confirmed records appear in the timeline after review.</Empty> :
      <Notice tone="denied" title="Access restricted">Request access in <Link href="/circle">Circle</Link>.</Notice>}
  </>;
}
