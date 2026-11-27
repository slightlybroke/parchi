# Parchi implementation plan

Phase 0 · 28 November 2026 IST · Proposed for review

## 1. Product and demonstration

**Your family's health, on record.** Care shouldn't depend on one person.

Parchi helps an authorized family member find the right documented information and take responsibility for a care task. Voice and text are entry points into a shared workflow. The differentiator is the combination of reviewed source evidence, patient-controlled access and explicit handover.

Demo with fictional Papa, a primary caregiver and a brother. The caregiver reviews a newly uploaded prescription, which changes the timeline and Ask results. The patient grants the brother prescription access, and the brother retrieves the documented record and opens its source. A subsequent ambiguous prescription shows an unresolved discrepancy with both authorized sources. The brother accepts and completes a separate care task. Demonstrate denial before sharing and after revocation, including direct source access. Use fictional medication labels and distinguish record review from clinical confirmation.

## 2. Application architecture

| Layer | Proposal |
|---|---|
| Web | Next.js 16 App Router, React 19, TypeScript 5.1+, Tailwind 4, native accessible controls and npm. Use Node 24 locally and in the image. |
| API | One FastAPI service on Python 3.12. Use Pydantic request/response models, Uvicorn and Python's built-in SQLite driver. Organize by records, access, Ask and care within the service. |
| Storage | One SQLite database and private originals directory in one named volume. Use versioned SQL migrations, foreign keys and transactions. Keep one API worker for the demo. |
| Contracts | Same-origin `/api` forwarding to FastAPI over Compose. FastAPI owns authorization, state transitions and clinical-record projections. Next.js renders the experience and submits explicit user actions. |

Runtime and package families are provisional. Node 24 exceeds Next.js 16's documented minimum of 20.9. Confirm exact supported patches, React and Tailwind peer compatibility, Python dependency resolution and image pins with clean builds when each layer starts. Commit npm and Python dependency locks at those gates. [Next.js installation](https://nextjs.org/docs/app/getting-started/installation) · [FastAPI version guidance](https://fastapi.tiangolo.com/deployment/versions/)

Use one canonical fictional scenario catalog with stable IDs and matching original documents. In Phase 1, load it through typed UI fixtures. In Phase 2, seed the database idempotently from that catalog. Replace fixture behavior with API calls as each vertical slice is verified. A queue, external database, vector index and LLM are outside the critical path.

## 3. Routes and screen hierarchy

| Route | Screen and primary action |
|---|---|
| `/` | Home. Choose a patient, ask a question, or open a pending task, recent record or review alert. |
| `/vault` | Filter records by patient, type and date. Add a PDF or image. |
| `/vault/[documentId]` → `/vault/[documentId]/review` | Open the authorized original. Compare it with proposed fields, correct them, then confirm reviewed facts. |
| `/memory` | Browse the patient's timeline, medication history, source links and unresolved discrepancies. |
| `/ask` | See the patient and language, speak or type, edit the transcript, then submit. View the answer, uncertainty and source cards. |
| `/circle` | See family relationships, request access, and grant or revoke specific scopes as the patient. |
| `/care` → `/care/[taskId]` | View assignments, draft and confirm a task, and accept, complete or cancel as permitted. |

Use an app shell with a visible patient picker and a separate, explicitly simulated identity switch. Desktop navigation lists all six modules. Mobile uses Home, Records, Ask, Care and Family, with Records opening Vault and Memory tabs. Identity changes clear prior protected views and refresh access. Patient switches are visible and any ambiguous reference requires clarification. Deep links use the same server checks as lists.

## 4. Domain and API boundaries

| Area | Model and invariants | Proposed API under `/api` |
|---|---|---|
| Identity | Person, DemoActor, DemoSession, directed Relationship/Alias. A server-issued session resolves the actor. An alias helps identify a patient and confers zero permissions. | `GET /health`, `GET /session`, `POST /demo/session`, `GET /family` |
| Circle | ConsentGrant records patient, recipient, category, operations, expiry and revocation. AccessRequest records a request separately from consent. Patient self-access and delegated grants are evaluated explicitly. | `GET/POST /consents`, `POST /consents/{id}/revoke`, `GET/POST /access-requests` |
| Vault | Document records patient, kind, encounter date, storage reference and hash. Extraction creates a separate unreviewed proposal. Evidence binds reviewed text to an immutable document and page or region when available. | `GET/POST /patients/{id}/documents`, `GET /documents/{id}`, `GET /documents/{id}/file`, `POST /documents/{id}/review` |
| Memory | Append-only HealthEvent and MedicationEvent records include effective and recorded dates, author, evidence and correction links. Medication actions include explicit start, continue, change, stop and unknown. Discrepancy links competing events and records the source and provenance of a resolution. | `GET /patients/{id}/timeline`, `POST /discrepancies/{id}/resolve` |
| Ask | Resolve actor, patient and supported intent, authorize, then query current reviewed evidence. Return a structured answer, clarification, conflict, restricted, not-found or unsupported result. A task suggestion is a draft. | `POST /ask` |
| Care | CareTask records patient, creator, assignee, due date if known, state and scoped source references. Draft → assigned → accepted → completed, with cancellation from allowed states. Grants and task actions remain independently auditable. | `GET/POST /tasks`, `GET /tasks/{id}`, `POST /tasks/{id}/{assign,accept,complete,cancel}` |

AuditEvent records actor, action, target and timestamp with minimal sensitive text. Confirm consequential actions explicitly. Check current scope and expected state inside write transactions. Make retrying a completed transition safe, and prevent duplicate facts or audit entries. An absent or unrelated medicine in a newer prescription leaves prior documented history intact. Unknown dates and contradictory facts stay unresolved until supported evidence is recorded. A family member's report has distinct provenance from clinician confirmation.

Ask supports latest documented medication by condition, latest prescription or lab report, medication history, documented follow-up and care task drafting through a bounded English/Hindi/Hinglish intent set. Retrieve only authorized records, including evidence needed for conflict explanations. When evidence is insufficient, explain the limitation. Never diagnose, prescribe, infer substitutions, invent medical facts or let a model authorize reads or perform writes.

## 5. Design system

Import `brand/tokens.css` and map it into Tailwind semantic roles. Use the existing wordmark and folded-slip SVGs with their prescribed sizes and spacing. Build the paper-and-forest app shell around a compact Ask panel, followed by actionable tasks and recent records. Share labeled fields, buttons, focus styles, patient selectors, status indicators, evidence cards and document previews. Keep the review pane beside the source on desktop and stack them with quick access to the source on mobile.

Use system font fallbacks with tested Devanagari rendering and language tags. Check 44 px targets, keyboard operation, visible focus, contrast, reduced motion and long Hindi text. Pair status color with words. Prototype empty, loading, failure, restricted, unresolved and mic-unavailable states. Capture 1440 px and 390 px views when browser tooling permits, and inspect 320 px overflow. Keep mock interactions explicitly labeled and preserve the approved screens as the API replaces fixtures.

## 6. Zero-key Docker startup

From a clean checkout, `docker compose up --build` publishes the actual app on port 3000. The default demo opens on Home. Compose starts an internal API, waits for health after migrations and idempotent seeding, and mounts the data volume only into the API. Use a same-origin proxy for cookies, JSON and streamed uploads/downloads. Replay the demo after a restart and confirm reviewed records, immutable sources, grants and task changes survive.

Compose has usable defaults without a `.env`. Provide `.env.example` if introducing optional settings. The default runtime needs no external service for typed Ask, review, access or care. A first build can require registry access for images and locked dependencies. Use bounded text extraction for text PDFs if feasible and always offer manual review for scans and images. Browser speech is optional, has a visible recording state, may use platform services and requires disclosure before recording. Keep editable text available throughout and make playback opt-in and stoppable.

## 7. Milestones and acceptance gates

| Phase | Exit gate |
|---|---|
| 0 · Plan | Product, trust boundaries, route map, data model and tool availability documented. Stop for review. |
| 1 · Design | Navigable synthetic screens cover the whole story and adverse states. Verify responsive layouts, keyboard navigation and relevant lint/build. Stop for product and design approval before foundation. |
| 2 · Foundation | Clean Compose boot on 3000 without keys or `.env`. Verify health, server-derived session identity, private API/storage, idempotent seed and restart persistence. |
| 3 · Vault + Memory | Upload, review and confirm a fictional record. Original opens through an authorized endpoint, and reviewed facts change the timeline. Test unreviewed, unrelated, out-of-order and contradictory evidence, explicit stops and cross-patient isolation. |
| 4 · Ask + Circle | A newly reviewed record changes a real source-backed result. Verify text and available speech, ambiguity and unsupported outcomes, grants, expiry and revocation across lists, queries, timeline and direct file access. |
| 5 · Care | A permitted caregiver assigns a task, the intended recipient accepts and completes it, and history survives restart. Verify unauthorized transitions, task/source scope separation and revocation. |
| 6 · Release | Rehearse a clean clone and the complete story. Run build/lint, backend tests and desktop/mobile checks. Verify README, fictional artifacts and contribution log. Prepare a max-three-minute demo and text-selectable pitch PDF as specified in the supplied brief. Hold for publication/submission approval. |

Record executed checks and remaining gaps after each phase. Keep the supplied 30 November 18:00 IST internal target and 23:59 IST submission deadline. If time is tight, defer OCR, external providers, broad language coverage, animation and optional hosting. Capture truthful Wispr Flow development evidence separately from product speech, and track original implementation work separately from planning material.

## 8. Risks and assumptions

| Risk or assumption | Handling |
|---|---|
| Docker and Python are unavailable on the current PATH | Phase 1 can use installed Node/npm. Phase 2 needs a Docker-capable environment for the release boot gate. Host Python is optional if the container runs the API and tests. |
| Cross-patient data or stale access leaks | Default deny by actor, patient, category and operation before fetching protected data. Filter lists and counts, use private no-store responses, invalidate UI state on switch, and check scope on every source request. Revocation blocks subsequent access; copies already viewed or saved cannot be recalled. |
| Simulated identity implies production security | Label it on every screen and assume anyone controlling the demo can switch personas. Use opaque server-managed session cookies and same-origin mutation checks. Keep real records out of the demo. |
| Misleading extraction, ambiguous medication and unsafe uploads | Validate file types and sizes, use opaque private storage names, bound parsing and preserve originals. Have users confirm patient and date. Store unresolved conflicts, show authorized evidence, and direct clinical questions to a qualified clinician or pharmacist. |
| Portability and state integrity | Use transactional database writes, stage files before publishing references, and clean up failed uploads safely. Check PDF parser licensing and dependencies before selecting one. Test keyless restart, including edited records and denied reads. |
| Speech and language coverage vary | Test the exact supported phrases and browser used in the demo. Provide typed input and honest unavailable/unsupported states. Keep optional providers off by default. |

Review proposal: approve the demo journey, screen hierarchy and brand treatment before Phase 1. Approve the working design before Phase 2. Exact runtime pins and the PDF parser remain open pending verification at their implementation gates.
