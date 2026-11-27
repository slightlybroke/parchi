# Parchi | UX specification

## Information architecture
Desktop sidebar: Home, Vault, Memory, Ask, Circle, Care. On mobile: Home, Records (Vault + Memory), Ask (central action), Care, Family. Patient selection is persistent but visible; never assume a silent switch. Assist is future only. Default entry is a labelled synthetic demo, not a login wall or a marketing page. Offer a small demo identity switcher with explicit simulation label.

## Screen requirements
| Screen | Key content | Main action |
|---|---|---|
| Home | Family members, Ask entry, pending care tasks, recent records, review alerts | Ask Parchi |
| Vault | Patient/type/date filters, document list, original preview, upload | Add record |
| Review | Source beside extracted fields; edit date, identity, condition, medicine, action, confidence; source reference | Confirm reviewed facts |
| Memory | Chronological events and medication history; source links; unresolved discrepancies | Review discrepancy |
| Ask | Patient context, mic and typed input, transcript, compact answer, source cards, permission/conflict states | Ask / play answer |
| Circle | Patient/relationship list, scoped grants, access request/revoke, audit snippet | Manage access |
| Care | Assigned/accepted/completed tasks with source links and explicit assignee | Accept or complete |

## Home composition
Desktop: quiet left sidebar, top bar with active identity and demo mode, central title + patient chips, primary Ask block with mic and type option, care tasks and recent records below. Mobile: header, patient picker, Ask panel, tasks, records; bottom nav. Avoid giant empty hero and dashboard charts without a purpose.

## Key states
- Empty vault: “Add your first health record” and manual entry fallback.
- Ingestion: progress, supported format, failure message, retry; no fake success.
- Review: unclear handwriting/identity/date highlighted; no silent guess.
- Ask: idle, recording, transcript ready, processing, answer + evidence, unresolved, denied, unsupported, network/provider unavailable.
- Permission: avoid revealing protected content in error messages, source previews or counts. Demo patient can grant/revoke; recipient acknowledges task separately.
- Care: draft, assigned, accepted, completed, cancelled; no automatic acceptance. Show status and who performed an action.

## First prototype constraints
Use typed fixture data from one canonical fixture module. Make the screens navigable; actual browser voice is not required for the design-only phase. Explicitly label simulated state; no fabricated OCR or AI outputs. Capture desktop (1440px) and mobile (390px) screenshots if browser tooling is available. Check at 320px, keyboard navigation, focus, contrast, reduced motion and truncation with long Hindi text. Stop for human review before expanding the UI or implementing external AI.

## Demo flow
Primary caregiver uploads new prescription → reviews extraction → memory changes → brother asks for Papa's record → sees source → new ambiguous prescription triggers conflict → patient grants scope → brother accepts and completes task. Provide a deliberate denied-access variant. Use fictional records and medication labels (A/B/C) or clearly fictional illustrative records; never prescribe.
