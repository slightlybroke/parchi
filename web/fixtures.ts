export type PersonId = "anika" | "papa" | "rohan" | "mummy";
export type ActorId = Exclude<PersonId, "mummy">;
export type Kind = "Prescription" | "Lab report" | "Visit note";
export type MedicationAction = "Start" | "Continue" | "Change" | "Stop" | "Replace" | "Reported" | "Unclear";
export type ReviewFields = {
  date: string | null; effectiveDate: string | null; medicine: string; condition: string;
  patientName: string; issuer: string; clinician: string; strength: string; instructions: string;
  followUp: string; observation: string; target: string; sourceText: string; page: number;
  action: MedicationAction; uncertain: boolean; resolvedMismatch: boolean;
};
export type Document = {
  id: string; patientId: PersonId; kind: Kind; title: string; date: string;
  issuer: string; medicine?: string; condition?: string;
  action?: MedicationAction; uncertain?: boolean; observation?: string; followUp?: string;
  mediaType?: string; uploadedAt?: string; ingestionStatus?: "extracted" | "manual";
};
export type ReviewedEvent = {
  documentId: string; page: number; patientId: PersonId; date: string;
  medicine: string; condition: string; action: MedicationAction; reviewer: ActorId;
  effectiveDate?: string | null; reviewedAt?: string | null; revision: number; supersedes?: number | null;
  strength?: string; instructions?: string; target?: string; sourceText?: string;
  uncertain?: boolean;
  fieldOrigins?: Record<string, "extracted-reviewed" | "manual-reviewed">;
};
export type DocumentDetail = Document & {
  pageCount?: number; rawPages?: string[]; patientMismatch?: boolean; categoryMismatch?: boolean;
  proposal?: Partial<ReviewFields> & { dateConflict?: boolean };
  draft?: ReviewFields | null; reviewHistory: (ReviewedEvent & ReviewFields)[];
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
export const medicationActions: MedicationAction[] = ["Unclear", "Start", "Continue", "Change", "Stop", "Replace", "Reported"];
export const samples = [{ id: "rx-27", date: "2026-11-27" }, { id: "rx-28", date: "2026-11-28" }];
export const prompts = [
  { label: "Papa’s latest prescription", query: "Find Papa’s latest prescription", lang: "en" },
  { label: "BP medicine history", query: "Show Papa’s BP medicine history", lang: "en" },
  { label: "पापा की BP की दवा", query: "पापा की BP की दवा", lang: "hi" },
  { label: "Latest lab report", query: "Find Papa’s latest lab report", lang: "en" },
  { label: "Follow-up details", query: "When is Papa’s follow-up?", lang: "en" },
  { label: "Draft a care task", query: "Draft a care task for Papa", lang: "en" },
  { label: "Papa ki BP ki dawai", query: "Papa ki BP ki dawai", lang: "hi-Latn" },
];
export function dateLabel(value: string) {
  return value ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(value)) : "Date unconfirmed";
}
