"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownRight, ArrowRight, ArrowUpRight, AudioLines, ChevronRight, FileText, Mic, Send, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Care, Circle, TaskRow } from "./collaboration";
import { askApi, currentWorkspace, resetAsk } from "./api";
import { CareDraftCard, Comparison, sourceIds, spokenSummary } from "./ask-output";
import { PacketContents } from "./care-packet";
import { DoctorSummary } from "./visit-summary";
import { usePlayback, useVoice, type VoiceLanguage } from "./voice";
import { canManage, discrepancy, type AskResult } from "./demo";
import { dateLabel, family, patients, prompts } from "./fixtures";
import { DocumentScreen, Memory, Vault } from "./records";
import { Empty, Notice, PageTitle, RecordLink, SectionTitle, Status } from "./ui";
import { Avatar, PatientPicker, useDemo } from "./workspace";

function Waveform() {
  const bars = [12, 20, 13, 27, 39, 19, 47, 65, 37, 82, 58, 27, 70, 96, 64, 37, 82, 56, 29, 60, 38, 20, 34, 16, 22, 9, 5];
  return <div className="waveform" aria-hidden="true">{bars.map((height, index) =>
    <span key={index} style={{ height: `${height}%`, opacity: index < 3 || index > 23 ? .35 : index % 3 === 0 ? .58 : 1 }} />)}</div>;
}

function Home() {
  const { state, dispatch } = useDemo();
  const documents = state.documents.filter((doc) => doc.patientId === state.patient).sort((a,b) => b.date.localeCompare(a.date));
  const tasks = state.tasks.filter((task) => task.patientId === state.patient && ["Assigned", "Accepted"].includes(task.status));
  const conflict = discrepancy(state, state.patient);
  const pending = documents.filter((doc) => !state.events.some((event) => event.documentId === doc.id));
  return <>
    <header className="home-heading">
      <div><h1>Your family’s health, <em>on record.</em></h1><p>Care shouldn’t depend on one person. Keep reviewed records and care handovers together.</p></div>
    </header>
    <details className="demo-guide">
      <summary>Explore the fictional demo <span>No account or API keys required.</span></summary>
      <p>See how another family member can take over with the patient’s permission.</p>
      <ol>
        <li>As Shubham, <Link href="/vault">review a fictional prescription in Vault</Link>.</li>
        <li>Use <Link href="/circle">Circle</Link> and the Demo identity selector to try patient-controlled access.</li>
        <li><Link href="/ask">Ask for Papa’s prescription</Link> by typing or speaking, then open its source.</li>
      </ol>
    </details>
    <div className="home-grid">
      <section className="voice-feature">
        <Waveform />
        <div className="voice-content">
          <span className="voice-kicker"><AudioLines size={17} aria-hidden="true" /> ASK PARCHI</span>
          <h2>Find a<br />health record.</h2>
          <p>Find a prescription, check a follow-up, or look back at a health change.</p>
          <Link className="button voice-button" href="/ask"><Mic size={17} aria-hidden="true" /> Ask Parchi <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
      </section>
      <section className="family-panel">
        <SectionTitle title="Family circle" href="/circle" action="Manage" />
        <div className="family-list" aria-label="Select an active patient">{patients.map((person) =>
          <button type="button" className="family-row" key={person} aria-pressed={state.patient === person} onClick={() => dispatch({ type: "patient", patient: person })}>
            <Avatar person={person} /><span className="row-copy"><strong>{family[person].name}</strong><small>{family[person].role}</small></span>
            {state.patient === person ? <span className="selected-dot" aria-label="Selected" /> : <ChevronRight size={15} className="family-arrow" aria-hidden="true" />}
          </button>)}</div>
      </section>
    </div>
    {conflict && <div className="home-alert"><Notice title="Medication discrepancy to review" tone="warning"><Link href="/memory">Open the timeline and both sources</Link></Notice></div>}
    {!conflict && pending.length > 0 && <div className="home-alert"><Notice title={`${pending.length} record${pending.length === 1 ? "" : "s"} awaiting review`}><Link href="/vault">Open Vault</Link></Notice></div>}
    <div className="home-bottom">
      <section><SectionTitle title="Recent records" href="/vault" action="Open Vault" /><p className="section-context">For {family[state.patient].name}</p>
        {documents.length ? <div className="row-list">{documents.slice(0, 3).map((doc) =>
          <RecordLink key={doc.id} doc={doc} reviewed={state.events.some((event) => event.documentId === doc.id)} />)}</div> :
          <Empty title="No visible records">Open Vault to see what is available to this demo identity.</Empty>}
      </section>
      <section><SectionTitle title="Care responsibilities" href="/care" action="View tasks" /><p className="section-context">For {family[state.patient].name}</p>
        {tasks.length ? <div className="row-list">{tasks.slice(0, 3).map((task) => <TaskRow key={task.id} task={task} />)}</div> :
          <Empty title="No open responsibilities">A new handover will appear here once assigned.</Empty>}
        <Link href="/circle" className="circle-link"><ShieldCheck size={18} aria-hidden="true" /><span>Manage who can see records</span><ArrowRight size={15} aria-hidden="true" /></Link>
      </section>
    </div>
  </>;
}

function AskResultView({ result }: { result: AskResult }) {
  switch (result.type) {
    case "restricted": return <Notice tone="denied" title="Access restricted">This demo identity does not have the needed scope. Visit <Link href="/circle">Circle</Link> to check access.</Notice>;
    case "clarify": return <Notice title="One detail to clarify">{result.message ?? "Choose the intended patient before asking again."}</Notice>;
    case "unsupported": return <Notice title="This question is outside the demo">Try a prescription, medication history, lab report, recorded follow-up or care task.</Notice>;
    case "empty": return <Empty title="No matching reviewed records">Try another question or check Vault for available records.</Empty>;
    case "task": return <section className="panel answer-panel"><h2>Draft a care responsibility</h2><p>Choose an assignee and confirm the handover in Care.</p><Link className="button primary" href="/care/new">Open task draft <ArrowRight size={16} /></Link></section>;
    case "task-draft": return <CareDraftCard draft={result.draft} />;
    case "comparison": return <Comparison result={result} />;
    case "doctor-summary": return <section className="panel answer-panel">
      <h2>Doctor visit summary · {result.summary.patient}</h2>
      <p>{result.summary.partial ? "Partial history. Includes only authorized reviewed records." : "Includes the reviewed records currently available to this identity."}</p>
      <Link className="button primary" href={`/care/summary?patient=${result.summary.patientId}`}>Open doctor visit summary <ArrowRight size={16} /></Link>
    </section>;
    case "handover-preview": return <section className="panel form-stack answer-panel">
      <h2>Handover preview</h2><p>{result.handover.task.title} · {result.handover.task.status}</p>
      <PacketContents packet={result.handover} />
      <Link className="button secondary" href={`/care/${result.handover.task.id}`}>Open care task</Link>
    </section>;
    case "original": return <section className="panel answer-panel"><h2>Original reviewed source</h2>
      <RecordLink doc={result.record.doc} />
      <Link className="text-link" href={`/vault/${result.record.doc.id}#original`}>Preview original · page {result.record.event.page}</Link>
    </section>;
    case "conflict": return <section className="answer-stack">
      <Notice tone="warning" title="Unresolved medication discrepancy">These records leave the medication change unclear. Ask the prescribing clinician or pharmacist to confirm.</Notice>
      <div className="row-list">{result.records.map(({ doc, event }) => <div key={doc.id}><p className="evidence-caption">{event.medicine} · {event.action}</p><RecordLink doc={doc} /></div>)}</div>
      <Link className="text-link" href="/memory">Open medication timeline <ArrowUpRight size={16} /></Link>
    </section>;
    case "uncertain": return <section className="answer-stack">
      <Notice tone="warning" title="Current treatment cannot be established">The reviewed sources leave the action or chronology uncertain.</Notice>
      <div className="row-list">{result.records.map(({ doc }) => <RecordLink key={doc.id} doc={doc} />)}</div>
    </section>;
    case "history": return <ol className="timeline">{result.records.map(({ doc, event }) =>
      <li key={doc.id}><time dateTime={event.effectiveDate || event.date || undefined}>{dateLabel(event.effectiveDate || event.date)}</time><div><h2>{event.medicine || doc.title}</h2><p>{event.action}{event.target && event.action === "Replace" ? ` · Replaces ${event.target}` : ""}</p><Link href={`/vault/${doc.id}#original`} className="text-link">Open source <ArrowUpRight size={15} /></Link></div><Status tone={event.action === "Unclear" ? "warning" : "good"}>{event.action === "Unclear" ? "Unclear" : "Reviewed"}</Status></li>)}</ol>;
    default: {
      const { doc, event } = result.record;
      return <section className="panel answer-panel"><div className="answer-type"><FileText size={18} aria-hidden="true" />{result.type === "lab" ? "Lab observation" : result.type === "follow-up" ? "Documented follow-up" : "Reviewed prescription"}</div>
        <h2>{result.type === "lab" ? doc.observation ?? doc.title : result.type === "follow-up" ? doc.followUp : event.medicine || doc.title}</h2>
        <p>{result.type === "prescription" && event.medicine ? `Documented action: ${event.action.toLowerCase()}. ` : ""}{event.date ? `Source dated ${dateLabel(event.date)}.` : "The source date is unknown."}</p>
        {result.type === "prescription" && <p>This is documented history. Current treatment is not established by record review.</p>}
        {event.action === "Unclear" && result.type === "prescription" && <Notice tone="warning" title="The source leaves the change unclear">Ask the prescribing clinician or pharmacist to confirm.</Notice>}
        <RecordLink doc={doc} />
      </section>;
    }
  }
}

function Ask() {
  const { state } = useDemo();
  const [input, setInput] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [language, setLanguage] = useState<VoiceLanguage>("hi-IN");
  const [muted, setMuted] = useState(false);
  const [result, setResult] = useState<AskResult>();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [feedback, setFeedback] = useState("");
  const request = useRef<AbortController | null>(null);
  const playbackCheck = useRef<AbortController | null>(null);
  const voice = useVoice(language, setInput);
  const playback = usePlayback();
  const { playing, stop: stopPlayback } = playback;
  const recording = voice.phase !== "idle";
  const summary = result && spokenSummary(result, language);
  const actor = state.actor;
  useEffect(() => () => {
    request.current?.abort();
    playbackCheck.current?.abort();
  }, []);

  useEffect(() => {
    if (!playing || !result) return;
    const ids = sourceIds(result);
    const controller = new AbortController();
    const timer = window.setInterval(async () => {
      try {
        const current = await currentWorkspace(controller.signal);
        if (!controller.signal.aborted && (current.actor !== actor || !ids.every((id) => current.documents.some((doc) => doc.id === id)))) {
          stopPlayback();
          setResult(undefined);
          setSubmitted("");
          setFeedback("Access changed. Ask again to refresh the result.");
        }
      } catch {
        if (!controller.signal.aborted) stopPlayback();
      }
    }, 2000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [playing, stopPlayback, result, actor]);

  async function speak() {
    if (!result || !summary || muted) return;
    setFeedback("");
    playbackCheck.current?.abort();
    const controller = new AbortController();
    playbackCheck.current = controller;
    try {
      const current = await currentWorkspace(controller.signal);
      if (controller.signal.aborted) return;
      if (current.actor !== actor || !sourceIds(result).every((id) => current.documents.some((doc) => doc.id === id))) {
        setResult(undefined);
        setSubmitted("");
        setFeedback("Access changed. Ask again to refresh the result.");
        return;
      }
      playback.play(summary, language);
    } catch {
      if (!controller.signal.aborted) setFeedback("Could not recheck source access for playback.");
    }
  }

  async function clearContext() {
    playbackCheck.current?.abort();
    playback.stop();
    voice.cancel();
    setResult(undefined);
    setSubmitted("");
    setInput("");
    setFeedback("");
    try {
      await resetAsk();
      setFeedback("Follow-up context cleared.");
    } catch {
      setFeedback("Could not clear server context. Try again.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!input.trim() || loading || recording) return;
    const controller = new AbortController();
    request.current = controller;
    playbackCheck.current?.abort();
    playback.stop();
    setFeedback("");
    setSubmitted(input.trim());
    setLoading(true);
    setFailed(false);
    setResult(undefined);
    try {
      const answer = await askApi(state.patient, input.trim(), controller.signal);
      if (!controller.signal.aborted) setResult(answer);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  return <>
    <PageTitle title="Ask Parchi" description="Find information already documented in your family’s records." action={<PatientPicker />} />
    <section className="ask-console">
      <div className="ask-intro"><button type="button" className="mic-button" aria-label="Start microphone" disabled={recording || loading} onClick={() => {
        playbackCheck.current?.abort(); playback.stop(); voice.start();
      }}><Mic size={25} aria-hidden="true" /></button>
        <div><h2>What would you like to find?</h2><p>Searching fictional records for {family[state.patient].name}</p></div>
      </div>
      <div className="voice-settings action-row">
        <label>Voice language <select className="field-control" value={language} disabled={recording} onChange={(event) => {
          playbackCheck.current?.abort(); playback.stop(); setLanguage(event.target.value as VoiceLanguage);
        }}><option value="hi-IN">Hindi / Hinglish</option><option value="en-IN">English (India)</option></select></label>
        <label className="check-line"><input type="checkbox" checked={muted} onChange={(event) => {
          setMuted(event.target.checked); playbackCheck.current?.abort(); playback.stop();
        }} /> Mute spoken responses</label>
      </div>
      <p className="voice-disclosure">Browser recognition may send audio to a speech service. Speak fictional details only. You can type instead.</p>
      {recording && <div className="voice-status" role="status">
        <strong>{voice.phase === "listening" ? "Listening…" : voice.phase === "finishing" ? "Finishing transcription…" : "Starting microphone…"}</strong>
        {voice.interim && <p dir="auto">{voice.interim}</p>}
        <div className="action-row">
          <button className="button secondary" type="button" disabled={voice.phase === "finishing"} onClick={voice.stop}>Stop listening</button>
          <button className="button secondary" type="button" onClick={voice.cancel}>Cancel recording</button>
        </div>
      </div>}
      {voice.error && <p className="notice warning" role="alert">{voice.error}</p>}
      <form className="question-form" onSubmit={submit}><label className="sr-only" htmlFor="question">Your question</label>
        <input id="question" value={input} readOnly={recording} onChange={(event) => setInput(event.target.value)} maxLength={240} placeholder="e.g. Find Papa’s latest prescription" />
        <button type="submit" className="button primary" disabled={!input.trim() || loading || recording}><Send size={17} aria-hidden="true" /> Ask</button>
      </form>
      <button type="button" className="text-link" disabled={loading} onClick={clearContext}>Clear follow-up context</button>
    </section>
    {loading && <p role="status">Searching fictional records…</p>}
    {failed && <p role="alert" className="notice denied">Ask is unavailable. Try submitting again.</p>}
    {feedback && <p role="status">{feedback}</p>}
    {result && <section className="result-region" aria-live="polite" aria-label="Fictional record result"><SectionTitle title="From the records" /><p className="submitted-question" dir="auto">{submitted}</p><AskResultView result={result} />
      {summary && <div className="voice-status">
        <p lang={language}>{summary}</p>
        <button className="button secondary" type="button" disabled={muted || recording} onClick={playback.playing ? playback.stop : speak}>{playback.playing ? "Stop playback" : "Play summary"}</button>
        {playback.error && <p role="status">{playback.error}</p>}
      </div>}
    </section>}
    <div className="suggestions"><strong>Try an example</strong><div className="action-row">{prompts.map((prompt) =>
      <button className="button secondary suggestion" key={prompt.label} type="button" disabled={recording} lang={prompt.lang} onClick={() => {
        setInput(prompt.query); document.getElementById("question")?.focus();
      }}>{prompt.label}<ArrowDownRight size={14} aria-hidden="true" /></button>)}</div></div>
  </>;
}

export function Screen({ section, id, review }: { section: string; id?: string; review: boolean }) {
  const { state } = useDemo();
  const router = useRouter();
  const scopeKey = patients.map((patient) => state.capabilities[patient].read.join(",")).join("|");
  const contextKey = `${state.actor}:${state.patient}:${scopeKey}`;
  switch (section) {
    case "vault": return id ? <DocumentScreen key={`${contextKey}:${id}`} id={id} review={review} /> : <Vault key={state.actor} />;
    case "memory": return <Memory />;
    case "ask": return <Ask key={contextKey} />;
    case "circle": return <Circle key={contextKey} />;
    case "care": return id === "summary" ? <DoctorSummary key={contextKey} /> : id === "new" && !canManage(state, state.patient) ?
      <Notice tone="denied" title="Task drafting unavailable"><button className="text-link" onClick={() => router.push("/care")}>Back to Care</button></Notice> :
      <Care key={`${contextKey}:${id}`} id={id === "new" ? undefined : id} fromAsk={id === "new"} />;
    default: return <Home />;
  }
}
