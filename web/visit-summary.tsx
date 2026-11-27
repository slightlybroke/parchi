"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { visitSummaryApi } from "./api";
import { SourceReference } from "./care-packet";
import type { VisitSummary } from "./demo";
import { useDemo } from "./workspace";
import { dateLabel, patients, type PersonId } from "./fixtures";
import { Notice, PageTitle } from "./ui";

export function DoctorSummary() {
  const { state } = useDemo();
  const requested = useSearchParams().get("patient");
  const patient = patients.find((id) => id === requested) ?? state.patient;
  const scope = state.capabilities[patient]?.read.join(",") ?? "";
  return <SummaryPage key={`${state.actor}:${patient}:${scope}`} patient={patient} />;
}

function SummaryPage({ patient }: { patient: PersonId }) {
  const [summary, setSummary] = useState<VisitSummary>();
  const [error, setError] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const printRequest = useRef<AbortController | null>(null);

  useEffect(() => () => printRequest.current?.abort(), []);

  useEffect(() => {
    const request = new AbortController();
    visitSummaryApi(patient, request.signal).then(setSummary, () => {
      if (!request.signal.aborted) setError(true);
    });
    return () => request.abort();
  }, [patient, attempt]);

  async function print() {
    const request = new AbortController();
    printRequest.current = request;
    setPrinting(true);
    try {
      const authorized = await visitSummaryApi(patient, request.signal);
      if (request.signal.aborted) return;
      flushSync(() => setSummary(authorized));
      window.print();
    } catch {
      if (request.signal.aborted) return;
      setSummary(undefined);
      setError(true);
    } finally {
      if (!request.signal.aborted) setPrinting(false);
    }
  }

  return <div className="doctor-summary-page">
    <div className="screen-only"><Link className="text-link" href="/care">Back to Care</Link>
      <PageTitle title="Doctor visit summary" description="Prepare a reviewed record for the next appointment."
        action={summary && <button type="button" className="button primary" onClick={print} disabled={printing}>Print or save PDF</button>} />
    </div>
    {error ? <Notice title="Summary unavailable" tone="denied">
      <p>Ask the patient to approve access, or try again if your connection was interrupted.</p>
      <button className="button secondary" type="button" onClick={() => { setError(false); setAttempt(attempt + 1); }}>Try again</button>
    </Notice> : summary ? <article className="panel form-stack visit-print">
      <h2>{summary.patient}</h2>
      <p>Generated {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(summary.generatedAt))} (India time).</p>
      {summary.partial && <p><strong>Partial history.</strong> This summary covers only available authorized information.</p>}
      <p>This summary may be incomplete and is not clinician-certified. Printed or downloaded copies cannot be remotely revoked.</p>
      {summary.conditions.length > 0 && <section><h3>Documented conditions</h3><ul>{summary.conditions.map((condition) => <li key={condition}>{condition}</li>)}</ul></section>}
      <section className="form-stack"><h3>Reviewed records and medication history</h3>
        {summary.records.length ? <ol className="row-list visit-records">{summary.records.map((record) => <li key={record.source.id}>
          <strong>{dateLabel(record.source.date)} · {record.source.kind}</strong>
          {record.effectiveDate && <p>Effective {dateLabel(record.effectiveDate)}</p>}
          {record.medicine && <p>{record.medicine} · {record.action}{record.target && ` · ${record.target}`}{record.uncertain && " · Uncertain"}</p>}
          {record.observation && <p>Reviewed observation: {record.observation}</p>}
          {record.followUp && <p>Documented follow-up: {record.followUp}</p>}
          <SourceReference source={record.source} />
        </li>)}</ol> : <p>No authorized reviewed records are available.</p>}
      </section>
      {summary.questions.length > 0 && <section className="form-stack"><h3>Questions for the clinician</h3>
        {summary.questions.map((question) => <div key={question.sources.map(({ id }) => id).join(":")}>
          <p>{question.prompt}</p>{question.sources.map((source) => <SourceReference key={source.id} source={source} />)}
        </div>)}</section>}
    </article> : <p role="status">Checking access and preparing the summary…</p>}
  </div>;
}
