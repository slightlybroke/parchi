# Parchi | Product brief

## Identity
Parchi / पर्ची. Family Health Operating System. Primary track: Healthcare. Secondary: Everyday accessibility. Tagline: Your family's health, on record. Mission: Care shouldn't depend on one person.

## The problem
One family member often manages prescriptions, clinic visits, lab reports, paper folders, phone photos and conversations. When that person is away, relatives repeatedly call them to find a prescription or reconstruct medical history. This is a coordination and access problem, not simply a storage problem. The founding insight is firsthand; no market validation or measured impact is claimed yet.

## Users and jobs
- Primary caregiver: organize records, review extracted facts, delegate a responsibility.
- Patient/parent: access their own history in familiar language; control who sees what.
- Authorized sibling or caregiver: find the correct documented information and source, accept a care responsibility, complete it without calling the primary caregiver.
- Clinician (future/optional): review a patient-approved, source-linked history; no clinician portal in MVP.

## Core workflow
1. Primary caregiver uploads a synthetic prescription to Papa's profile, verifies identity/date and reviews extracted data against source.
2. Parchi turns reviewed data into dated evidence-linked events; originals remain intact.
3. Brother asks in Hindi/Hinglish/English for Papa's BP medicine or latest prescription.
4. Server resolves relationship and checks permissions before retrieval. Returns last confirmed documented record plus source/date; distinguishes uncertainty from fact.
5. A newer ambiguous prescription creates an unresolved discrepancy, not an automatic replacement. Show both sources and request confirmation by clinician/pharmacist.
6. Patient grants a limited scope; caregiver accepts a task and completes it. Audit the lifecycle. Revocation blocks subsequent reads.

## Modules
| Module | Prototype must do | Later |
|---|---|---|
| Vault | Upload PDF/image, identify patient, date, type, original preview, text extraction/manual review | ABDM, advanced handwriting |
| Memory | Timeline, medication events, explicit stop/replace, conflict flags, evidence | Broader longitudinal intelligence |
| Ask | Voice and text, patient-aware retrieval, source cards, abstention | Broader multilingual conversation |
| Circle | Demo identities, patient consent scopes, revoke, server-side filtering | Real identity, cross-device sync |
| Care | Create/accept/complete a task with scoped access | Advanced care collaboration |
| Assist | Not in MVP | Wellbeing/emergency features |

## Minimum query intents
- Retrieve latest documented medication for a condition (e.g. BP).
- Find latest prescription or lab report for a named patient.
- List medication changes over time.
- Find documented follow-up details.
- Prepare a care task draft (confirmed by user before creation).
Unsupported intents: show a clear fallback, never invent.

## Acceptance and non-goals
- A newly reviewed record must alter actual results, not select a canned response.
- Ambiguous change produces a persistent review state. A newer unrelated prescription does not erase earlier medicines.
- Cross-patient and unauthorized requests cannot reveal document text, title, metadata or file URL.
- A user can use typed input and manual review if AI, OCR or speech fails. Use labelled keyless demo fixtures; do not pretend fixtures are live AI.
- Persistent task and event state survives reload and service restart.
- No diagnosis, medication advice, automatic drug substitutions, pharmacy ordering, marketplace, insurance, ABDM integration, wearable syncing or emergency monitoring in MVP.

## Proposed validation
Measure elapsed time to find a prescription, number of calls required to finish a delegated task, accuracy of seeded scenario responses and zero leaks in permission tests. Targets (not results): 10 seconds to locate a record, 15 seconds for a supported query, 60 seconds for a handover, all seeded conflicts flagged. Interview/test with consenting users using fictional records only.
