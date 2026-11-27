import { documents, family, initialEvents, initialTasks, type ActorId, type CareTask, type Document, type Grant, type Kind, type PersonId, type ReviewedEvent, type TaskStatus } from "./fixtures";

export type Demo = {
  actor: ActorId; patient: PersonId; documents: Document[]; events: ReviewedEvent[];
  grants: Grant[]; tasks: CareTask[]; requests: { patient: PersonId; actor: ActorId; kind: Kind }[];
  relationships: Partial<Record<ActorId, Partial<Record<PersonId, string>>>>;
};
export const initialDemo: Demo = {
  actor: "anika", patient: "papa", documents, events: initialEvents, grants: [], tasks: initialTasks, requests: [], relationships: {},
};

export function canManage(actor: ActorId, patient: PersonId) {
  return actor === patient || (actor === "anika" && (patient === "papa" || patient === "mummy"));
}
export function canRead(state: Demo, patient: PersonId, kind: Kind) {
  return canManage(state.actor, patient) || state.grants.some((grant) =>
    grant.patientId === patient && grant.recipient === state.actor && grant.kind === kind && !grant.revoked);
}
export function visibleDocuments(state: Demo) {
  return state.documents.filter((doc) => canRead(state, doc.patientId, doc.kind));
}
export function visibleTasks(state: Demo) {
  return state.tasks.filter((task) =>
    task.patientId === state.actor || task.creator === state.actor || task.assignee === state.actor && task.status !== "Draft");
}
export function reviewedRecords(state: Demo, patient: PersonId) {
  return visibleDocuments(state).filter((doc) => doc.patientId === patient).flatMap((doc) => {
    const event = state.events.findLast((item) => item.documentId === doc.id);
    return event ? [{ doc, event }] : [];
  }).sort((left, right) => right.event.date.localeCompare(left.event.date));
}
export function discrepancy(records: ReturnType<typeof reviewedRecords>) {
  const prescriptions = records.filter(({ doc, event }) => doc.kind === "Prescription" && event.condition && event.medicine);
  const unclear = prescriptions.find(({ event }) => event.action === "Unclear");
  if (!unclear) return;
  const earlier = prescriptions.find(({ event }) => event.date <= unclear.event.date &&
    event.condition.toLowerCase() === unclear.event.condition.toLowerCase() &&
    event.medicine !== unclear.event.medicine && !["Unclear", "Stop"].includes(event.action));
  if (earlier) return { unclear, earlier };
}

type Action =
  | { type: "actor"; actor: ActorId }
  | { type: "patient"; patient: PersonId }
  | { type: "relationship"; person: PersonId; label: string }
  | { type: "add"; document: Document }
  | { type: "review"; event: ReviewedEvent }
  | { type: "consent"; recipient: ActorId; kind: Kind; revoke?: boolean }
  | { type: "request"; kind: Kind }
  | { type: "draft"; task: CareTask }
  | { type: "task"; id: string; status: TaskStatus; at: string };

export function demoReducer(state: Demo, action: Action): Demo {
  switch (action.type) {
    case "actor": return { ...state, actor: action.actor };
    case "patient": return { ...state, patient: action.patient };
    case "relationship": {
      if (state.actor === action.person) return state;
      return { ...state, relationships: { ...state.relationships, [state.actor]: {
        ...state.relationships[state.actor], [action.person]: action.label.trim(),
      } } };
    }
    case "add":
      if (!canManage(state.actor, action.document.patientId) || state.documents.some((doc) => doc.id === action.document.id)) return state;
      return { ...state, documents: [action.document, ...state.documents] };
    case "review": {
      const original = state.documents.find((doc) => doc.id === action.event.documentId);
      if (!original || !canManage(state.actor, original.patientId) || !canManage(state.actor, action.event.patientId) ||
        state.events.some((event) => event.documentId === original.id) || original.patientId !== action.event.patientId) return state;
      return { ...state, events: [...state.events, action.event] };
    }
    case "consent": {
      const { actor, patient } = state;
      if (actor !== patient || action.recipient === actor) return state;
      const existing = state.grants.filter((grant) => !(grant.patientId === patient && grant.recipient === action.recipient && grant.kind === action.kind));
      return { ...state, grants: [...existing, { patientId: patient, recipient: action.recipient, kind: action.kind, operation: "read", revoked: action.revoke }] };
    }
    case "request":
      if (canRead(state, state.patient, action.kind) || state.requests.some((request) =>
        request.patient === state.patient && request.actor === state.actor && request.kind === action.kind)) return state;
      return { ...state, requests: [...state.requests, { patient: state.patient, actor: state.actor, kind: action.kind }] };
    case "draft":
      if (!canManage(state.actor, action.task.patientId) || action.task.creator !== state.actor) return state;
      return { ...state, tasks: [action.task, ...state.tasks] };
    case "task": {
      const task = state.tasks.find((item) => item.id === action.id);
      if (!task) return state;
      const creator = state.actor === task.creator;
      const assignee = state.actor === task.assignee;
      const allowed =
        (creator && task.status === "Draft" && action.status === "Assigned") ||
        (assignee && task.status === "Assigned" && action.status === "Accepted") ||
        (assignee && task.status === "Accepted" && action.status === "Completed") ||
        (creator && ["Draft", "Assigned", "Accepted"].includes(task.status) && action.status === "Cancelled");
      if (!allowed) return state;
      return { ...state, tasks: state.tasks.map((item) => item.id === task.id ? {
        ...task, status: action.status, history: [...task.history, { actor: state.actor, action: action.status, at: action.at }],
      } : item) };
    }
  }
}

type RecordWithEvidence = ReturnType<typeof reviewedRecords>[number];
export type AskResult =
  | { type: "prescription" | "lab" | "follow-up"; record: RecordWithEvidence }
  | { type: "history"; records: RecordWithEvidence[] }
  | { type: "conflict"; records: RecordWithEvidence[] }
  | { type: "task" | "restricted" | "unsupported" | "empty" | "clarify" };

export function answerQuestion(state: Demo, question: string): AskResult {
  const query = question.toLowerCase();
  const mentioned = (Object.keys(family) as PersonId[]).filter((id) =>
    query.includes(family[id].name.toLowerCase()) || (id === "papa" && query.includes("पापा")) ||
    (id === "mummy" && query.includes("मम्मी")));
  if (mentioned.length > 1 || (mentioned.length === 1 && mentioned[0] !== state.patient)) return { type: "clarify" };
  if (/what should|which should|diagnos|treat|ऐसी दवा बताओ/.test(query)) return { type: "unsupported" };
  if (/task|handover|काम/.test(query)) return { type: canManage(state.actor, state.patient) ? "task" : "restricted" };
  const lab = /lab|blood|रिपोर्ट/.test(query);
  const history = /history|changes|इतिहास/.test(query);
  const followUp = /follow.up|फॉलो/.test(query);
  if (!lab && !history && !followUp && !/prescription|medicine|\bbp\b|दवा|dawai|dawa/.test(query)) return { type: "unsupported" };
  const kind: Kind = lab ? "Lab report" : "Prescription";
  if (!canRead(state, state.patient, kind)) return { type: "restricted" };
  const records = reviewedRecords(state, state.patient).filter(({ doc, event }) =>
    doc.kind === kind && (!/\bbp\b/.test(query) || event.condition.toLowerCase() === "bp"));
  const conflict = !lab && !followUp ? discrepancy(records) : undefined;
  if (conflict) return { type: "conflict", records: [conflict.unclear, conflict.earlier] };
  const matching = followUp ? records.filter(({ doc }) => doc.followUp) : records;
  if (!matching.length) return { type: "empty" };
  if (history) return { type: "history", records: matching };
  return { type: lab ? "lab" : followUp ? "follow-up" : "prescription", record: matching[0] };
}
