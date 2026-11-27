export type PersonId = "anika" | "papa" | "rohan" | "mummy";
export type ActorId = Exclude<PersonId, "mummy">;
export type Kind = "Prescription" | "Lab report" | "Visit note";
export type MedicationAction = "Start" | "Continue" | "Change" | "Stop" | "Unclear";
export type Document = {
  id: string; patientId: PersonId; kind: Kind; title: string; date: string;
  issuer: string; original: string; medicine?: string; condition?: string;
  action?: MedicationAction; uncertain?: boolean; observation?: string; followUp?: string;
};
export type ReviewedEvent = {
  documentId: string; page: number; patientId: PersonId; date: string;
  medicine: string; condition: string; action: MedicationAction; reviewer: ActorId;
};
export type Grant = {
  patientId: PersonId; recipient: ActorId; kind: Kind; operation: "read"; revoked?: boolean;
};
export type TaskStatus = "Draft" | "Assigned" | "Accepted" | "Completed" | "Cancelled";
export type CareTask = {
  id: string; patientId: PersonId; creator: ActorId; assignee: ActorId; title: string;
  due: string; status: TaskStatus; sourceId?: string;
  history: { actor: ActorId; action: TaskStatus; at: string }[];
};

export const family = {
  anika: { name: "Anika", fullName: "Anika Rao", initials: "AR", role: "Primary caregiver", color: "sage" },
  papa: { name: "Papa", fullName: "Dev Rao", initials: "DR", role: "Father", color: "sage" },
  mummy: { name: "Mummy", fullName: "Meera Rao", initials: "MR", role: "Mother", color: "rose" },
  rohan: { name: "Rohan", fullName: "Rohan Rao", initials: "RR", role: "Brother", color: "gold" },
} as const;
export const patients: PersonId[] = ["papa", "mummy", "anika", "rohan"];
export const actors: ActorId[] = ["anika", "papa", "rohan"];
export const kinds: Kind[] = ["Prescription", "Lab report", "Visit note"];
export const medicationActions: MedicationAction[] = ["Start", "Continue", "Change", "Stop", "Unclear"];
export const documents: Document[] = [
  { id: "rx-24", patientId: "papa", kind: "Prescription", title: "BP follow-up prescription", date: "2026-11-24", issuer: "Maple Family Clinic", original: "BP follow-up. Continue Medicine A. Review again on 12 December 2026.", medicine: "Medicine A", condition: "BP", action: "Continue", followUp: "12 December 2026" },
  { id: "lab-18", patientId: "papa", kind: "Lab report", title: "Routine blood work", date: "2026-11-18", issuer: "Maple Diagnostics", original: "Routine panel collected on 18 November 2026. The report records HbA1c as 5.6%.", observation: "HbA1c · 5.6% as documented" },
  { id: "visit-12", patientId: "papa", kind: "Visit note", title: "Clinic visit summary", date: "2026-11-12", issuer: "Maple Family Clinic", original: "Routine follow-up visit. Bring previous records to the next appointment." },
  { id: "mummy-16", patientId: "mummy", kind: "Visit note", title: "Annual check-in", date: "2026-11-16", issuer: "Maple Family Clinic", original: "Annual check-in. The next review date was not recorded." },
];
export const samples: Document[] = [
  { id: "rx-27", patientId: "papa", kind: "Prescription", title: "New BP follow-up prescription", date: "2026-11-27", issuer: "Maple Family Clinic", original: "BP follow-up. Continue Medicine A. Next review on 12 December 2026.", medicine: "Medicine A", condition: "BP", action: "Continue", followUp: "12 December 2026" },
  { id: "rx-28", patientId: "papa", kind: "Prescription", title: "Prescription with unclear change", date: "2026-11-28", issuer: "Maple Family Clinic", original: "BP follow-up. Medicine B … [remaining note illegible]. No readable stop or replace instruction.", medicine: "Medicine B", condition: "BP", action: "Unclear", uncertain: true },
];
export const prompts = [
  { label: "Papa’s latest prescription", query: "Find Papa’s latest prescription", lang: "en" },
  { label: "BP medicine history", query: "Show Papa’s BP medicine history", lang: "en" },
  { label: "पापा की BP की दवा", query: "पापा की BP की दवा", lang: "hi" },
  { label: "Latest lab report", query: "Find Papa’s latest lab report", lang: "en" },
  { label: "Follow-up details", query: "When is Papa’s follow-up?", lang: "en" },
  { label: "Draft a care task", query: "Draft a care task for Papa", lang: "en" },
  { label: "Papa ki BP ki dawai", query: "Papa ki BP ki dawai", lang: "hi-Latn" },
];
export const initialEvents: ReviewedEvent[] = documents.map((doc) => ({
  documentId: doc.id, page: 1, patientId: doc.patientId, date: doc.date,
  medicine: doc.medicine ?? "", condition: doc.condition ?? "", action: doc.action ?? "Unclear", reviewer: "anika",
}));
export const initialTasks: CareTask[] = [
  { id: "appointment", patientId: "papa", creator: "anika", assignee: "anika", title: "Book Papa’s follow-up visit", due: "2026-11-30", status: "Assigned", sourceId: "rx-24", history: [{ actor: "anika", action: "Assigned", at: "2026-11-27T10:00:00+05:30" }] },
  { id: "organize", patientId: "papa", creator: "anika", assignee: "anika", title: "Organize November records", due: "", status: "Completed", history: [{ actor: "anika", action: "Completed", at: "2026-11-26T10:00:00+05:30" }] },
];

export function dateLabel(value: string) {
  return value ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(value)) : "Date unconfirmed";
}
