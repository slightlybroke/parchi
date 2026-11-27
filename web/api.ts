import type { Action, AskResult, Demo, Snapshot } from "./demo";
import type { PersonId } from "./fixtures";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, body?: object, signal?: AbortSignal, readText = false): Promise<T> {
  const response = await fetch(`/api${path}`, {
    cache: "no-store", signal,
    ...(body && {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Parchi-Demo": "workspace" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError(response.status, payload?.error?.message ?? "The Parchi service is unavailable. Try again.");
  }
  return readText ? response.text() as Promise<T> : response.json();
}

export async function openWorkspace(signal?: AbortSignal) {
  try {
    return await request<Snapshot>("/workspace", undefined, signal);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    return request<Snapshot>("/demo/session", { actor: "anika" }, signal);
  }
}

export const askApi = (patientId: PersonId, question: string) =>
  request<AskResult>("/ask", { patientId, question });

export const originalApi = (id: string, signal: AbortSignal) =>
  request<string>(`/documents/${encodeURIComponent(id)}/file`, undefined, signal, true);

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
      await request(`${patient}/samples/${action.sample}`, {});
      break;
    case "review": {
      const { documentId, date, medicine, condition, action: medicationAction, confirmed } = action;
      await request(`/documents/${documentId}/review`, { date, medicine, condition, action: medicationAction, confirmed });
      break;
    }
    case "consent":
      await request(`${patient}/consents`, { recipient: action.recipient, kind: action.kind, revoke: action.revoke ?? false });
      break;
    case "request":
      await request(`${patient}/access-requests`, { kind: action.kind });
      break;
    case "draft":
      ({ id } = await request<{ id: string }>("/tasks", { patientId: state.patient, title: action.title,
        assignee: action.assignee, due: action.due || null, sourceId: action.sourceId }));
      break;
    case "task":
      await request(`/tasks/${action.id}/transition`, { status: action.status });
      break;
  }
  return { snapshot: await request<Snapshot>("/workspace"), id };
}
