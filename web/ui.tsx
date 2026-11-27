import Link from "next/link";
import { AlertCircle, ArrowRight, ChevronRight, ClipboardList, FileText, FlaskConical, LockKeyhole, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { family, dateLabel, type Document, type Kind } from "./fixtures";

export const kindIcons: Record<Kind, LucideIcon> = { Prescription: FileText, "Lab report": FlaskConical, "Visit note": ClipboardList };
export function PageTitle({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <header className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</header>;
}
export function SectionTitle({ title, href, action }: { title: string; href?: string; action?: string }) {
  return <header className="section-heading"><h2>{title}</h2>{href && <Link className="text-link" href={href}>{action}<ArrowRight size={15} aria-hidden="true" /></Link>}</header>;
}
export function Status({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "warning" | "good" }) {
  return <span className={`status ${tone}`}>{children}</span>;
}
export function Notice({ title, children, tone = "neutral" }: { title: string; children?: ReactNode; tone?: "neutral" | "warning" | "denied" }) {
  const Icon = tone === "denied" ? LockKeyhole : AlertCircle;
  return <div className={`notice ${tone}`}><Icon size={20} aria-hidden="true" /><div><strong>{title}</strong>{children && <div>{children}</div>}</div></div>;
}
export function RecordLink({ doc, reviewed = true }: { doc: Document; reviewed?: boolean }) {
  const Icon = kindIcons[doc.kind];
  return <Link className="record-row" href={`/vault/${doc.id}`}>
    <span className={`icon-tile ${doc.kind === "Lab report" ? "rose" : doc.kind === "Visit note" ? "gold" : "sage"}`}><Icon size={19} strokeWidth={1.7} aria-hidden="true" /></span>
    <span className="row-copy"><strong>{doc.title}</strong><small>{doc.kind} · {family[doc.patientId].name} · {dateLabel(doc.date)}</small></span>
    <Status tone={reviewed ? "good" : "warning"}>{reviewed ? "Reviewed" : "Needs review"}</Status>
    <ChevronRight className="row-arrow" size={16} aria-hidden="true" />
  </Link>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}
