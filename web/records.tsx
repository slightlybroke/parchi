"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, FilePlus2, FolderOpen, Search, Upload } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { documentApi, originalApi } from "./api";
import { canManage, canRead, reviewedRecords } from "./demo";
import { dateLabel, family, kinds, medicationActions, samples, type DocumentDetail, type Kind, type MedicationAction, type ReviewFields, type ReviewedEvent } from "./fixtures";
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
  const [file, setFile] = useState<File>();
  const [category, setCategory] = useState<Kind>("Prescription");
  const [uploading, setUploading] = useState(false);
  const allowed = canManage(state, state.patient);
  const records = state.documents.filter((doc) => doc.patientId === state.patient &&
    (kind === "all" || doc.kind === kind) &&
    `${doc.title} ${doc.kind} ${doc.issuer} ${doc.date}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((one, two) => order === "newest" ? two.date.localeCompare(one.date) : one.date.localeCompare(two.date));

  async function selectSample(sample: { id: string }) {
    const result = await dispatch({ type: "add", sample: sample.id });
    if (result?.id) router.push(`/vault/${result.id}/review`);
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || uploading) return;
    setUploading(true);
    try {
      const result = await dispatch({ type: "upload", file, kind: category });
      if (result?.id) router.push(`/vault/${result.id}/review`);
    } finally {
      setUploading(false);
    }
  }
  return <>
    <PageTitle title="Parchi Vault" description="Find the originals behind your family’s health history."
      action={allowed && <button type="button" className="button primary" aria-expanded={adding} onClick={() => setAdding(!adding)}><FilePlus2 size={18} /> Add record</button>} />
    <RecordsTabs section="vault" />
    {allowed && adding && <section className="panel add-panel" aria-label="Add a fictional record">
      <h2>Add a fictional record</h2>
      <p>Adding to {family[state.patient].name}. Choose a fictional PDF, JPEG or PNG up to 8 MiB.</p>
      <form className="form-stack" onSubmit={upload}>
        <label>Document category<select value={category} onChange={(event) => setCategory(event.target.value as Kind)}>
          {kinds.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="upload-field"><Upload size={20} /><span>Choose a fictional PDF or image</span>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(event) => setFile(event.target.files?.[0])} />
        </label>
        <button className="button primary" type="submit" disabled={!file || uploading}>{uploading ? "Processing document…" : "Upload and review"}</button>
      </form>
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

function DocumentPaper({ doc }: { doc: DocumentDetail }) {
  const [original, setOriginal] = useState<string>();
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [showPdf, setShowPdf] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    originalApi(doc.id, controller.signal).then(async (blob) => {
      if (controller.signal.aborted) return;
      if (!doc.mediaType) {
        const text = await blob.text();
        if (!controller.signal.aborted) setOriginal(text);
        return;
      }
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc.id, doc.mediaType]);
  return <article className="document-paper" id="original">
    <header><span className="document-emblem"><FolderOpen size={22} /></span><div><strong>{doc.issuer || "Original document"}</strong><small>Fictional source · {doc.pageCount ?? 1} page(s)</small></div></header>
    <h2>{doc.kind}</h2>
    <dl><div><dt>Patient</dt><dd>{family[doc.patientId].fullName}</dd></div><div><dt>Record date</dt><dd>{dateLabel(doc.date)}</dd></div></dl>
    {failed ? <p role="alert">Original unavailable. Reload this page to try again.</p> : url ?
      <div className="original-preview">
        {doc.mediaType?.startsWith("image/") && <picture><img src={url} alt="Original uploaded fictional document" /></picture>}
        <a className="text-link" href={url} target="_blank" rel="noopener noreferrer">Open original {doc.mediaType === "application/pdf" ? "PDF" : "image"} <ArrowUpRight size={15} /></a>
        <a className="text-link" href={`/api/documents/${doc.id}/file`}>Download original</a>
        {doc.mediaType === "application/pdf" && <>
          <label className="pdf-page-picker">Extracted page <select value={page} onChange={(event) => setPage(Number(event.target.value))}>
            {Array.from({ length: doc.pageCount ?? 1 }, (_, index) => <option key={index} value={index + 1}>{index + 1}</option>)}
          </select></label>
          <pre>{doc.rawPages?.[page - 1] || "No readable text layer on this page. Open the original for manual review."}</pre>
          <button type="button" className="text-link" aria-expanded={showPdf} onClick={() => setShowPdf(!showPdf)}>{showPdf ? "Hide inline PDF" : "Show inline PDF"}</button>
          {showPdf && <iframe className="pdf-preview" src={`${url}#page=${page}`} title="Original PDF preview" />}
        </>}
      </div> : original === undefined ? <p role="status">Opening original…</p> : <p>{original}</p>}
    <footer>Fictional demonstration record</footer>
  </article>;
}

function ReviewForm({ doc, reviewed }: { doc: DocumentDetail; reviewed?: ReviewedEvent }) {
  const { state, dispatch } = useDemo();
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);
  const [saved, setSaved] = useState(false);
  const initial = doc.draft ?? doc.reviewHistory[0] ?? reviewed ?? doc.proposal ?? doc;
  const flags = doc.patientMismatch || doc.categoryMismatch || doc.proposal?.dateConflict;
  const condition = initial.condition?.toLocaleLowerCase();
  const medicine = initial.medicine?.toLocaleLowerCase();
  const comparison = doc.kind === "Prescription" && reviewedRecords(state, doc.patientId).find(({ doc: prior, event }) =>
    prior.id !== doc.id && prior.kind === "Prescription" && event.medicine &&
    (!initial.date || !event.date || event.date <= initial.date) &&
    (event.medicine.toLocaleLowerCase() === medicine || (condition && event.condition.toLocaleLowerCase() === condition)));
  function collect(form: HTMLFormElement): ReviewFields {
    const data = new FormData(form);
    const read = (key: string) => String(data.get(key) ?? "").trim();
    return {
      date: read("date") || null, effectiveDate: read("effectiveDate") || null,
      medicine: read("medicine"), condition: read("condition"), patientName: read("patientName"),
      issuer: read("issuer"), clinician: read("clinician"), strength: read("strength"),
      instructions: read("instructions"), followUp: read("followUp"), observation: read("observation"),
      target: read("target"), sourceText: read("sourceText"), page: Number(read("page")) || 1,
      action: read("action") as MedicationAction || "Unclear", uncertain: data.has("uncertain"),
      resolvedMismatch: data.has("resolvedMismatch"),
    };
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed) return;
    const result = await dispatch({ type: "review", documentId: doc.id,
      fields: collect(event.currentTarget), corrects: reviewed?.revision });
    if (result) {
      await dispatch({ type: "patient", patient: doc.patientId });
      router.push("/memory");
    }
  }
  return <form className="panel form-stack review-form" onSubmit={submit}>
    <div><h2>{reviewed ? "Correct reviewed fields" : "Review proposed fields"}</h2>
      <p>{doc.draft ? "Saved draft." : doc.ingestionStatus === "extracted" ? "Prefilled fields are unreviewed PDF text proposals." : "Enter available values from the original."} Blank fields stay unknown. Confirming records a transcription.</p>
    </div>
    {(initial.action === "Unclear" && initial.medicine || doc.uncertain) && <Notice tone="warning" title="Unclear medication change">Keep the action unclear if the original cannot confirm it.</Notice>}
    {comparison && <Notice title="Related reviewed source">
      <p>{comparison.event.medicine} · {comparison.event.action} · {dateLabel(comparison.event.date)}</p>
      <Link href={`/vault/${comparison.doc.id}#original`} target="_blank" rel="noopener noreferrer">Compare with original</Link>
    </Notice>}
    {flags && <Notice tone="warning" title="Source requires a second check">{[
      doc.patientMismatch && "Patient name differs from the assigned profile.",
      doc.categoryMismatch && "The extracted category differs from the assigned category.",
      doc.proposal?.dateConflict && "The source contains multiple or unsupported dates.",
    ].filter(Boolean).join(" ")}</Notice>}
    <label>Assigned patient<input value={family[doc.patientId].fullName} readOnly /></label>
    <label>Patient name as written<input name="patientName" maxLength={500} defaultValue={"patientName" in initial ? initial.patientName : ""} /></label>
    <div className="form-columns"><label>Document date<input type="date" name="date" defaultValue={initial.date ?? ""} /></label>
      <label>Effective date (if documented)<input type="date" name="effectiveDate" defaultValue={"effectiveDate" in initial ? initial.effectiveDate ?? "" : ""} /></label></div>
    {doc.kind === "Prescription" && <>
      <div className="form-columns"><label>Medicine<input name="medicine" maxLength={500} defaultValue={initial.medicine} /></label><label>Condition<input name="condition" maxLength={500} defaultValue={initial.condition} /></label></div>
      <label>Documented action<select name="action" defaultValue={initial.action ?? "Unclear"}>{medicationActions.map((action) => <option key={action}>{action}</option>)}</select></label>
    </>}
    {([
      ["issuer", "Facility"], ["clinician", "Clinician"],
      ...(doc.kind === "Prescription" ? [["strength", "Documented strength"], ["instructions", "Documented instructions"], ["target", "Explicitly replaced medicine"]] : [["observation", "Documented observation"]]),
      ["followUp", "Documented follow-up"], ["sourceText", "Source quote"],
    ] as [keyof ReviewFields, string][]).map(([key, label]) => {
      const value = (initial as Partial<ReviewFields>)[key];
      return <label key={key}>{label}<input name={key} maxLength={500} defaultValue={typeof value === "string" ? value : ""} /></label>;
    })}
    <label>Evidence page<input type="number" name="page" min={1} max={doc.pageCount ?? 1} defaultValue={"page" in initial ? initial.page : 1} /></label>
    <label className="check-line"><input type="checkbox" name="uncertain" defaultChecked={initial.uncertain} /> Some source details are uncertain.</label>
    {flags && <label className="check-line"><input type="checkbox" name="resolvedMismatch" required /> I checked the flagged source fields and confirmed the assigned patient and category.</label>}
    <label className="check-line"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I checked the assigned patient, date and fields against the source.</label>
    <div className="action-row"><button className="button primary" type="submit" disabled={!confirmed}>Confirm reviewed facts</button>
      <button className="button secondary" type="button" onClick={async (event) => {
        const form = event.currentTarget.form;
        if (form && await dispatch({ type: "review-draft", documentId: doc.id, fields: collect(form) })) setSaved(true);
      }}>Save draft</button></div>
    {saved && <p role="status">Draft saved. It does not appear in health history.</p>}
  </form>;
}
export function DocumentScreen({ id, review }: { id: string; review: boolean }) {
  const { state } = useDemo();
  const doc = state.documents.find((item) => item.id === id);
  const reviewed = state.events.findLast((event) => event.documentId === id);
  const [detail, setDetail] = useState<DocumentDetail>();
  const [failed, setFailed] = useState(false);
  const accessible = Boolean(doc);
  useEffect(() => {
    if (!accessible) return;
    const controller = new AbortController();
    documentApi(id, controller.signal).then((result) => {
      if (!controller.signal.aborted) setDetail(result);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id, accessible, reviewed?.revision]);
  const editing = doc && canManage(state, doc.patientId);
  return <>
    <Link className="text-link back-link" href="/vault"><ArrowLeft size={16} /> Back to Vault</Link>
    {!doc || failed ? <><PageTitle title="Document" description="Original record preview" /><Notice tone="denied" title="Record unavailable">This record may be missing or outside your current demo access.</Notice></> :
      !detail ? <p role="status">Opening authorized document…</p> :
      <>
        <PageTitle title={review ? "Review document" : doc.title} description={`${family[doc.patientId].name} · ${doc.kind} · ${dateLabel(doc.date)}`}
          action={!review && editing && <Link href={`/vault/${doc.id}/review`} className="button primary">{reviewed ? "Correct record" : "Review record"} <ArrowUpRight size={16} /></Link>} />
        <div className="document-layout">
          <DocumentPaper doc={detail} />
          {review && editing ? <ReviewForm key={doc.id} doc={detail} reviewed={reviewed} /> :
            <section className="panel document-summary"><Status tone={reviewed ? "good" : "warning"}>{reviewed ? "Reviewed" : "Needs review"}</Status><h2>Record details</h2>
              {doc.uploadedAt && <p>Uploaded {dateLabel(doc.uploadedAt)}</p>}
              {reviewed ? <><p>Reviewed by {family[reviewed.reviewer].name}. {reviewed.medicine && `${reviewed.medicine} · ${reviewed.action}`}</p><Link className="text-link" href="/memory">Open health timeline <ArrowUpRight size={16} /></Link></> :
                <p>Review the original before these fields appear in the timeline.</p>}
              {reviewed?.fieldOrigins && <p>Reviewed values include {Array.from(new Set(Object.values(reviewed.fieldOrigins)))
                .map((origin) => origin === "extracted-reviewed" ? "confirmed PDF proposals" : "manual entries or corrections").join(" and ")}.</p>}
              {detail.reviewHistory.length > 0 && <details>
                <summary>Review history</summary>
                <ol>{detail.reviewHistory.map((item) => <li key={item.revision}>
                  {dateLabel(item.reviewedAt ?? "")} · {family[item.reviewer].name} · {item.medicine || "Document review"} · {item.action}
                </li>)}</ol>
              </details>}
            </section>}
        </div>
      </>}
  </>;
}

export function Memory() {
  const { state, dispatch } = useDemo();
  const [medicationOnly, setMedicationOnly] = useState(false);
  const records = reviewedRecords(state, state.patient);
  const conflicts = state.discrepancies.filter(({ unclear }) => unclear.event.patientId === state.patient);
  const filtered = medicationOnly ? records.filter(({ doc }) => doc.kind === "Prescription") : records;
  return <>
    <PageTitle title="Parchi Memory" description="A dated history of reviewed records and medication changes." action={<PatientPicker />} />
    <RecordsTabs section="memory" />
    {conflicts.map((conflict) => <div className="form-stack spaced" key={conflict.unclear.doc.id}>
      <Notice tone={conflict.confirmation ? "neutral" : "warning"} title={conflict.confirmation ? "Clinician source recorded" : "Unresolved medication discrepancy"}>
        <p>Earlier evidence lists {conflict.earlier.event.medicine} ({conflict.earlier.event.action.toLowerCase()}). The other record lists {conflict.unclear.event.medicine} and leaves the change uncertain.</p>
        <div className="action-row"><Link href={`/vault/${conflict.earlier.doc.id}#original`}>Earlier source</Link><Link href={`/vault/${conflict.unclear.doc.id}#original`}>Disputed source</Link>
          {conflict.confirmation && <Link href={`/vault/${conflict.confirmation.source.doc.id}#original`}>Clinician source · {conflict.confirmation.attribution}</Link>}</div>
        {!conflict.confirmation && <p>Ask the prescribing clinician or pharmacist to confirm.</p>}
      </Notice>
      {!conflict.confirmation && canManage(state, state.patient) && <details className="panel">
        <summary>Record clinician confirmation</summary>
        <form className="form-stack spaced" onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          await dispatch({ type: "confirmation", documentId: conflict.unclear.doc.id,
            sourceId: String(data.get("sourceId")), attribution: String(data.get("attribution")) });
        }}>
          <p>Use a separate reviewed clinician document that explicitly explains the change.</p>
          <label>Confirmation source<select name="sourceId" required defaultValue=""><option value="" disabled>Choose a reviewed source</option>
            {records.filter(({ doc, event }) => doc.id !== conflict.unclear.doc.id && event.revision > 0).map(({ doc }) =>
              <option key={doc.id} value={doc.id}>{doc.title} · {dateLabel(doc.date)}</option>)}
          </select></label>
          <label>Clinician or facility on source<input name="attribution" maxLength={100} required /></label>
          <label className="check-line"><input type="checkbox" required /> I verified the confirmation in the source.</label>
          <button className="button primary" type="submit">Record source confirmation</button>
        </form>
      </details>}
      {!conflict.confirmation && canManage(state, state.patient) &&
        <Link className="text-link" href={`/care/new?source=${conflict.unclear.doc.id}&clarification=${conflict.unclear.doc.id}`}>Draft a clarification task <ArrowUpRight size={15} /></Link>}
      {conflict.careTasks?.map((task) => <Link key={task.id} className="text-link" href={`/care/${task.id}`}>Clarification handover · {task.status}</Link>)}
    </div>)}
    <div className="filter-row"><button type="button" className="button secondary" aria-pressed={!medicationOnly} onClick={() => setMedicationOnly(false)}>All events</button>
      <button type="button" className="button secondary" aria-pressed={medicationOnly} onClick={() => setMedicationOnly(true)}>Medication changes</button></div>
    {filtered.length ? <ol className="timeline">{filtered.map(({ doc, event }) => <li key={doc.id}>
      <time dateTime={event.effectiveDate || event.date || undefined}>{dateLabel(event.effectiveDate || event.date)}{event.effectiveDate ? " · Effective" : ""}</time>
      <div><h2>{event.medicine || doc.title}</h2><p>{event.medicine ? [event.action, event.condition, event.strength].filter(Boolean).join(" · ") : doc.kind}</p>
        {event.target && event.action === "Replace" && <p>Explicitly replaces {event.target}</p>}
        {event.instructions && <p>{event.instructions}</p>}
        <Link href={`/vault/${doc.id}#original`} className="text-link">Page {event.page} · {doc.title} <ArrowUpRight size={15} /></Link></div>
      <Status tone={(event.action === "Unclear" && event.medicine) || event.uncertain ? "warning" : "good"}>{(event.action === "Unclear" && event.medicine) || event.uncertain ? "Unclear" : "Reviewed"}</Status>
    </li>)}</ol> : kinds.some((kind) => canRead(state, state.patient, kind)) ? <Empty title="No reviewed events here yet">Confirmed records appear in the timeline after review.</Empty> :
      <Notice tone="denied" title="Access restricted">Request access in <Link href="/circle">Circle</Link>.</Notice>}
  </>;
}
