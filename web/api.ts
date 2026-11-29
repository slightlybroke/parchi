import type { Action, AskResult, Demo, Handover, Snapshot, VisitSummary } from "./demo";
import type { DocumentDetail, PersonId } from "./fixtures";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let slowRequests = 0;
const wakeListeners = new Set<(waking: boolean) => void>();

function notifyWake() {
  const waking = slowRequests > 0;
  wakeListeners.forEach((listener) => listener(waking));
}

export function subscribeBackendWake(listener: (waking: boolean) => void) {
  wakeListeners.add(listener);
  listener(slowRequests > 0);
  return () => {
    wakeListeners.delete(listener);
  };
}

async function request<T>(path: string, body?: object, signal?: AbortSignal, blob = false): Promise<T> {
  let markedSlow = false;
  const timer = typeof window !== "undefined"
    ? window.setTimeout(() => {
        markedSlow = true;
        slowRequests += 1;
        notifyWake();
      }, 2500)
    : undefined;

  try {
    const response = await fetch(`/api${path}`, {
      cache: "no-store", signal,
      ...(body && {
        method: "POST",
        headers: { ...(body instanceof FormData ? {} : { "Content-Type": "application/json" }), "X-Parchi-Demo": "workspace" },
        body: body instanceof FormData ? body : JSON.stringify(body),
      }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new ApiError(response.status, payload?.error?.message ?? "The Parchi service is unavailable. Try again.");
    }
    return blob ? response.blob() as Promise<T> : response.json();
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
    if (markedSlow) {
      slowRequests = Math.max(0, slowRequests - 1);
      notifyWake();
    }
  }
}

export async function openWorkspace(signal?: AbortSignal) {
  try {
    return await request<Snapshot>("/workspace", undefined, signal);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    return request<Snapshot>("/demo/session", { actor: "anika" }, signal);
  }
}

export const askApi = (patientId: PersonId, question: string, signal?: AbortSignal) =>
  request<AskResult>("/ask", { patientId, question }, signal);

export const resetAsk = () => request<{ ok: boolean }>("/ask/reset", {});
export const currentWorkspace = (signal?: AbortSignal) => request<Snapshot>("/workspace", undefined, signal);
export const handoverApi = (taskId: string, signal: AbortSignal) =>
  request<Handover>(`/tasks/${encodeURIComponent(taskId)}/handover`, undefined, signal);
export const visitSummaryApi = (patient: PersonId, signal?: AbortSignal) =>
  request<VisitSummary>(`/patients/${patient}/doctor-summary`, undefined, signal);

export const originalApi = (id: string, signal: AbortSignal) =>
  request<Blob>(`/documents/${encodeURIComponent(id)}/file`, undefined, signal, true);

export const documentApi = (id: string, signal: AbortSignal) =>
  request<DocumentDetail>(`/documents/${encodeURIComponent(id)}`, undefined, signal);

export async function updateWorkspace(state: Demo, action: Exclude<Action, { type: "patient" }>) {
  const patient = `/patients/${state.patient}`;
  let id: string | undefined;
  switch (action.type) {
    case "actor":
      return { snapshot: await request<Snapshot>("/demo/session", { actor: action.actor }), id };
    case "relationship":
      await request(`/relationships/${action.person}`, { label: action.label });
      break;
    case "add":
      ({ id } = await request<{ id: string }>(`${patient}/samples/${action.sample}`, {}));
      break;
    case "upload": {
      const form = new FormData();
      form.set("file", action.file);
      ({ id } = await request<{ id: string }>(`${patient}/documents?kind=${encodeURIComponent(action.kind)}`, form));
      break;
    }
    case "review":
      await request(`/documents/${action.documentId}/review`, { ...action.fields, confirmed: true, corrects: action.corrects });
      break;
    case "review-draft":
      await request(`/documents/${action.documentId}/draft`, action.fields);
      break;
    case "confirmation":
      await request(`/documents/${action.documentId}/confirmation`, {
        sourceId: action.sourceId, attribution: action.attribution, confirmed: true,
      });
      break;
    case "consent":
      await request(`${patient}/consents`, { recipient: action.recipient, kind: action.kind, revoke: action.revoke ?? false });
      break;
    case "request":
      await request(`${patient}/access-requests`, { kind: action.kind });
      break;
    case "draft":
      ({ id } = await request<{ id: string }>("/tasks", { patientId: action.patientId ?? state.patient, title: action.title,
        assignee: action.assignee, due: action.due || null, sourceId: action.sourceId,
        discrepancyId: action.discrepancyId, confirmed: true }));
      break;
    case "attach":
      await request(`/tasks/${action.taskId}/evidence`, { sourceId: action.sourceId, confirmed: true });
      break;
    case "task":
      await request(`/tasks/${action.id}/transition`, { status: action.status });
      break;
  }
  return { snapshot: await request<Snapshot>("/workspace"), id };
}
