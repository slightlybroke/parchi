"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronRight, ClipboardList, Plus, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { canManage, canRead } from "./demo";
import { actors, dateLabel, family, kinds, patients, type ActorId, type CareTask, type Kind, type TaskStatus } from "./fixtures";
import { Empty, Notice, PageTitle, SectionTitle, Status } from "./ui";
import { Avatar, PatientPicker, useDemo } from "./workspace";
import { HandoverPanel } from "./care-packet";

export function Circle() {
  const { state, dispatch } = useDemo();
  const [recipient, setRecipient] = useState<ActorId>("rohan");
  const [kind, setKind] = useState<Kind>("Prescription");
  const [feedback, setFeedback] = useState("");
  const [relationshipFeedback, setRelationshipFeedback] = useState("");
  const self = state.actor === state.patient;
  const grants = state.grants.filter((grant) => grant.patientId === state.patient && (self || grant.recipient === state.actor));
  const requests = state.requests.filter((request) => request.patient === state.patient && (self || request.actor === state.actor) &&
    !state.grants.some((grant) => grant.patientId === request.patient && grant.recipient === request.actor && grant.kind === request.kind && !grant.revoked));
  const hasScope = grants.some((grant) => grant.recipient === (self ? recipient : state.actor) && grant.kind === kind && !grant.revoked);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (hasScope || (self && recipient === state.actor)) return;
    if (await dispatch(self ? { type: "consent", recipient, kind } : { type: "request", kind })) {
      setFeedback(self ? "Demo access granted." : "Demo access request saved.");
    }
  }
  return <>
    <PageTitle title="Parchi Circle" description="Manage who can see the records a family member chooses to share." action={<PatientPicker />} />
    <div className="module-columns">
      <section><SectionTitle title="Family members" /><div className="row-list">{patients.map((person) =>
        <div className="member-row" key={person}><Avatar person={person} /><div className="row-copy"><strong>{family[person].fullName}</strong><small>{state.relationships[state.actor]?.[person] || family[person].role}</small></div>{state.actor === person && <Status tone="good">You</Status>}</div>)}</div>
        {state.patient !== state.actor && <form className="panel form-stack spaced" onSubmit={async (event) => {
          event.preventDefault();
          const label = String(new FormData(event.currentTarget).get("relationship"));
          if (await dispatch({ type: "relationship", person: state.patient, label })) {
            setRelationshipFeedback(label.trim() ? "Relationship label saved." : "Default relationship label restored.");
          }
        }}>
          <label>Relationship label for {family[state.patient].name}
            <input name="relationship" maxLength={32} defaultValue={state.relationships[state.actor]?.[state.patient] ?? ""} placeholder={family[state.patient].role} />
          </label>
          <p className="help">This label is personal to your demo identity. Consent is managed separately.</p>
          <button className="button secondary" type="submit">Save relationship label</button>
          {relationshipFeedback && <p role="status">{relationshipFeedback}</p>}
        </form>}
      </section>
      <section><SectionTitle title={`Access to ${family[state.patient].name}’s records`} />
        <form className="panel form-stack" onSubmit={submit}>
          <Notice title="Demo-only identity">The server checks these permissions against fictional records.</Notice>
          {self && <label>Share with<select value={recipient} onChange={(event) => setRecipient(event.target.value as ActorId)}>
            {actors.map((actor) => <option key={actor} value={actor} disabled={actor === state.actor}>{family[actor].name}</option>)}
          </select></label>}
          <label>Record scope<select value={kind} onChange={(event) => setKind(event.target.value as Kind)}>{kinds.map((item) => <option key={item}>{item}</option>)}</select></label>
          <button className="button primary" type="submit" disabled={hasScope || (self ? recipient === state.actor : canRead(state, state.patient, kind) || requests.some((request) => request.actor === state.actor && request.kind === kind))}><ShieldCheck size={17} />{self ? "Grant read access" : "Request read access"}</button>
          {feedback && <p role="status">{feedback}</p>}
          {!self && <p className="help">Only the patient can grant or revoke access. Switch to Papa to demonstrate consent for Papa’s records.</p>}
        </form>
      </section>
    </div>
    <section className="spaced"><SectionTitle title="Consent and requests" />
      {!grants.length && !requests.length ? <Empty title="No consent or requests to show" /> :
        <div className="row-list">
          {grants.map((grant) => <div key={`${grant.recipient}-${grant.kind}`} className="member-row">
            <Avatar person={grant.recipient} /><div className="row-copy"><strong>{family[grant.recipient].name} · {grant.kind}</strong><small>Read access · {grant.revoked ? "Revoked" : "Granted"}</small></div>
            {self && !grant.revoked && <button type="button" className="button secondary" onClick={async () => {
              if (await dispatch({ type: "consent", recipient: grant.recipient, kind: grant.kind, revoke: true })) setFeedback("Demo access revoked.");
            }}>Revoke</button>}
          </div>)}
          {requests.map((request) => <div className="member-row" key={`${request.actor}-${request.kind}`}><Avatar person={request.actor} /><div className="row-copy"><strong>{family[request.actor].name} · {request.kind}</strong><small>Read access requested</small></div></div>)}
        </div>}
    </section>
  </>;
}

export function TaskRow({ task }: { task: CareTask }) {
  return <Link className="record-row" href={`/care/${task.id}`}>
    <span className="icon-tile gold"><ClipboardList size={19} /></span>
    <span className="row-copy"><strong>{task.title}</strong><small>{family[task.assignee].name}{task.due ? ` · Due ${dateLabel(task.due)}` : ""}</small></span>
    <Status tone={task.status === "Completed" ? "good" : "neutral"}>{task.status}</Status><ChevronRight className="row-arrow" size={16} />
  </Link>;
}

export function Care({ id, fromAsk }: { id?: string; fromAsk?: boolean }) {
  const { state, dispatch } = useDemo();
  const [showForm, setShowForm] = useState(fromAsk ?? false);
  const [filter, setFilter] = useState<"all" | "open" | "history">("all");
  const router = useRouter();
  const query = useSearchParams();
  const requestedSource = query.get("source");
  const requestedDiscrepancy = query.get("clarification");
  const discrepancy = state.discrepancies.find(({ unclear, confirmation }) =>
    unclear.doc.id === requestedDiscrepancy && unclear.doc.patientId === state.patient && !confirmation);
  const tasks = state.tasks;
  const task = tasks.find((item) => item.id === id);
  const managed = canManage(state, state.patient);
  const records = state.documents.filter((doc) => doc.patientId === state.patient && state.events.some((event) => event.documentId === doc.id));

  async function draft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title")).trim();
    if (!title || !managed || (requestedDiscrepancy && (!discrepancy || !data.has("confirmClarification")))) return;
    const result = await dispatch({ type: "draft", title, assignee: data.get("assignee") as ActorId,
      due: String(data.get("due")), sourceId: discrepancy?.unclear.doc.id ?? (String(data.get("source") ?? "") || undefined),
      discrepancyId: discrepancy?.unclear.doc.id });
    if (result?.id) router.push(`/care/${result.id}`);
  }

  if (id) {
    const source = state.documents.find((doc) => doc.id === task?.sourceId);
    const transitions: { label: string; status: TaskStatus; show: boolean }[] = task ? [
      { label: "Assign task", status: "Assigned", show: task.status === "Draft" && task.creator === state.actor },
      { label: "Accept responsibility", status: "Accepted", show: task.status === "Assigned" && task.assignee === state.actor },
      { label: "Mark complete", status: "Completed", show: task.status === "Accepted" && task.assignee === state.actor },
      { label: "Cancel task", status: "Cancelled", show: ["Draft", "Assigned", "Accepted"].includes(task.status) && task.creator === state.actor },
    ] : [];
    return <>
      <Link className="text-link back-link" href="/care"><ArrowLeft size={16} /> Back to Care</Link>
      <PageTitle title={task?.title ?? "Care task"} description={task ? `For ${family[task.patientId].name} · Assigned to ${family[task.assignee].name}` : "Care handover"} />
      {task ? <div className="module-columns">
        <section className="panel form-stack"><h2>Responsibility</h2><Status tone={task.status === "Completed" ? "good" : "neutral"}>{task.status}</Status>
          {task.due && <p>Due {dateLabel(task.due)}</p>}
          {source && <Link className="text-link" href={`/vault/${source.id}`}>Open source · {source.title}</Link>}
          <div className="action-row">{transitions.filter((step) => step.show).map(({ label, status }) =>
            <button type="button" className={`button ${status === "Cancelled" ? "secondary" : "primary"}`} key={status} onClick={() => dispatch({ type: "task", id, status })}>{label}</button>)}</div>
        </section>
        <section><SectionTitle title="Task history" /><ol className="row-list">{task.history.map((item) => <li className="member-row" key={item.action}>
          <Avatar person={item.actor} size="small" /><div className="row-copy"><strong>{item.action} · {family[item.actor].name}</strong><small>{dateLabel(item.at)}</small></div>
        </li>)}</ol></section>
      </div> : <Notice tone="denied" title="Task unavailable">This task may be missing or outside your current demo access.</Notice>}
      {task && <HandoverPanel task={task} />}
    </>;
  }

  const filtered = tasks.filter((item) => item.patientId === state.patient &&
    (filter === "all" || (["Completed", "Cancelled"].includes(item.status) === (filter === "history"))));
  return <>
    <PageTitle title="Parchi Care" description="Make it clear who is taking care of what."
      action={<div className="action-row"><Link className="button secondary" href="/care/summary">Doctor visit summary</Link>
        {managed && <button className="button primary" type="button" aria-expanded={showForm} onClick={() => setShowForm(!showForm)}><Plus size={18} /> New task</button>}
      </div>} />
    {requestedDiscrepancy && !discrepancy && <Notice title="Clarification unavailable">Open Memory to check the current patient and discrepancy.</Notice>}
    {managed && showForm && (!requestedDiscrepancy || discrepancy) && <form className="panel form-stack draft-form" onSubmit={draft}>
      <h2>Draft a responsibility for {family[state.patient].name}</h2>
      <p>The recipient can see and accept the task after you assign it. Record access is managed in Circle.</p>
      <label>Task name<input name="title" defaultValue={requestedSource ? "Request clarification from the clinician" : fromAsk ? `Coordinate ${family[state.patient].name}’s follow-up` : ""} required maxLength={100} placeholder="e.g. Book a follow-up visit" /></label>
      <div className="form-columns"><label>Assign to<select name="assignee" defaultValue="rohan">{actors.map((actor) => <option value={actor} key={actor}>{family[actor].name}</option>)}</select></label>
        <label>Due date (optional)<input type="date" name="due" /></label></div>
      {discrepancy ? <><p>Clarification source · {discrepancy.unclear.doc.title}</p>
        <label className="check-line"><input type="checkbox" name="confirmClarification" required /> I checked the patient, caregiver and clarification source.</label></> :
        <label>Source record (optional)<select name="source" defaultValue={records.some((doc) => doc.id === requestedSource) ? requestedSource ?? "" : ""}><option value="">No source</option>{records.map((doc) => <option key={doc.id} value={doc.id}>{doc.title}</option>)}</select></label>}
      <button type="submit" className="button primary">Save draft</button>
    </form>}
    <div className="filter-row"><PatientPicker />{(["all", "open", "history"] as const).map((item) =>
      <button key={item} className="button secondary" type="button" aria-pressed={filter === item} onClick={() => setFilter(item)}>{{ all: "All tasks", open: "Open", history: "History" }[item]}</button>)}</div>
    {filtered.length ? <div className="row-list">{filtered.map((item) => <TaskRow key={item.id} task={item} />)}</div> :
      <Empty title="No tasks in this view">Assigned responsibilities and their history appear here.</Empty>}
  </>;
}
