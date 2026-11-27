import { type ActorId, type CareTask, type Document, type Grant, type Kind, type PersonId, type ReviewedEvent, type ReviewFields, type TaskStatus, family } from "./fixtures";

type RecordWithEvidence = { doc: Document; event: ReviewedEvent };
type Discrepancy = { unclear: RecordWithEvidence; earlier: RecordWithEvidence;
  careTasks?: { id: string; status: TaskStatus }[];
  confirmation?: { source: RecordWithEvidence; attribution: string; recordedAt: string } };

export type ReviewedSource = { id: string; title: string; kind: Kind; date: string; page: number };
export type Handover = {
  task: CareTask;
  sources: ReviewedSource[];
  attachments: { source: ReviewedSource; revision: number; actor: ActorId; attachedAt: string; superseded: boolean }[];
  observation: { value: string; source: ReviewedSource } | null;
  discrepancy: { status: string; sources: ReviewedSource[]; confirmation: ReviewedSource | null } | null;
  accessRequired: boolean;
  canAttach: boolean;
};
export type VisitSummary = {
  patientId: PersonId; patient: string; generatedAt: string; partial: boolean; conditions: string[];
  records: { source: ReviewedSource; effectiveDate?: string | null; medicine: string; action: ReviewedEvent["action"];
    target: string; observation: string; uncertain: boolean; followUp: string }[];
  questions: { prompt: string; sources: ReviewedSource[] }[];
};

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
  | { type: "draft"; title: string; assignee: ActorId; due: string; sourceId?: string; patientId?: PersonId; discrepancyId?: string }
  | { type: "attach"; taskId: string; sourceId: string }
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
  | { type: "task-draft"; draft: { patientId: PersonId; assignee: ActorId | null; title: string; due: string | null;
      source: Document | null; discrepancyId?: string; confirmation: "required"; consent: string } }
  | { type: "doctor-summary"; summary: VisitSummary }
  | { type: "handover-preview"; handover: Handover }
  | { type: "clarify"; message?: string }
  | { type: "task" | "restricted" | "unsupported" | "empty" };
