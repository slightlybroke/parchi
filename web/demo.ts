import { type ActorId, type CareTask, type Document, type Grant, type Kind, type PersonId, type ReviewedEvent, type ReviewFields, type TaskStatus, family } from "./fixtures";

type RecordWithEvidence = { doc: Document; event: ReviewedEvent };
type Discrepancy = { unclear: RecordWithEvidence; earlier: RecordWithEvidence;
  confirmation?: { source: RecordWithEvidence; attribution: string; recordedAt: string } };

export type Snapshot = {
  actor: ActorId;
  family: typeof family;
  documents: Document[];
  events: ReviewedEvent[];
  grants: Grant[];
  tasks: CareTask[];
  requests: { patient: PersonId; actor: ActorId; kind: Kind }[];
  relationships: Partial<Record<ActorId, Partial<Record<PersonId, string>>>>;
  capabilities: Record<PersonId, { manage: boolean; read: Kind[] }>;
  discrepancies: Discrepancy[];
};

export type Demo = Snapshot & { patient: PersonId };
export type Action =
  | { type: "actor"; actor: ActorId }
  | { type: "patient"; patient: PersonId }
  | { type: "relationship"; person: PersonId; label: string }
  | { type: "add"; sample: string }
  | { type: "upload"; file: File; kind: Kind }
  | { type: "review"; documentId: string; fields: ReviewFields; corrects?: number }
  | { type: "review-draft"; documentId: string; fields: ReviewFields }
  | { type: "confirmation"; documentId: string; sourceId: string; attribution: string }
  | { type: "consent"; recipient: ActorId; kind: Kind; revoke?: boolean }
  | { type: "request"; kind: Kind }
  | { type: "draft"; title: string; assignee: ActorId; due: string; sourceId?: string; patientId?: PersonId }
  | { type: "task"; id: string; status: TaskStatus };

export function canManage(state: Demo, patient: PersonId) {
  return state.capabilities[patient]?.manage ?? false;
}
export function canRead(state: Demo, patient: PersonId, kind: Kind) {
  return state.capabilities[patient]?.read.includes(kind) ?? false;
}
export function reviewedRecords(state: Demo, patient: PersonId) {
  return state.events.filter((event) => event.patientId === patient).flatMap((event) => {
    const doc = state.documents.find((item) => item.id === event.documentId);
    return doc ? [{ doc, event }] : [];
  });
}
export function discrepancy(state: Demo, patient: PersonId) {
  return state.discrepancies.find(({ unclear, confirmation }) => unclear.event.patientId === patient && !confirmation);
}

export type AskResult =
  | { type: "prescription" | "lab" | "follow-up" | "original"; record: RecordWithEvidence }
  | { type: "history" | "conflict" | "uncertain"; records: RecordWithEvidence[] }
  | { type: "comparison"; records: [RecordWithEvidence, RecordWithEvidence]; unresolved: boolean }
  | { type: "task-draft"; draft: { patientId: PersonId; assignee: ActorId; title: string; due: string | null;
      source: Document | null; confirmation: "required"; consent: string } }
  | { type: "clarify"; message?: string }
  | { type: "task" | "restricted" | "unsupported" | "empty" };
