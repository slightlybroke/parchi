# Decision log

| Decision | Status | Reason |
|---|---|---|
| Parchi / पर्ची, tagline, mission, module names | Working identity locked by project owner | Familiar prescription metaphor and future extension |
| Fresh repository; no Caren code reuse | Locked | Distinct identity and fresh implementation |
| Brand palette Forest/Paper/Sage/Ink | Locked for prototype | User-provided values |
| Provisional receipt-style mark and typography | Proposed | Editable assets, review before finalizing |
| Next.js + FastAPI + SQLite | Proposed baseline | Familiar stack, persistent keyless Docker; verify toolchain |
| UI design before vertical implementation | Proposed | Fast feedback; timebox, don't build UI twice |
| Synthetic-data-only prototype | Required for safe demo | Avoid sensitive information and false clinical claims |
| No mandatory external keys | Required by supplied brief | Reliable judging startup |

Record future decisions with date, alternatives, tradeoffs and approval status. Do not silently change scope or brand.

## Demo personalization · 29 November 2026 IST

- At the founder's request, the fictional primary caregiver displays as Shubham (initial S), without an invented surname. Keep `anika` as the stable actor/person ID and preserve all relationship mappings, permissions, history and medical fixtures.
- Update fresh-seed profiles and frontend labels only; no schema or existing-volume migration. Recording uses an isolated fresh demo volume. The founder's personal inspiration does not make any demo family profile or medical record real.

## Phase 0 proposals · 28 November 2026 IST

| Decision | Status | Alternatives and tradeoffs |
|---|---|---|
| Next.js 16/Node 24 plus FastAPI/Python 3.12 and SQLite, with a same-origin proxy and private volume | Proposed | One full-stack service would reduce container count. The two-service baseline preserves the documented API and ingestion boundary. Exact dependency and image pins are open until clean builds verify compatibility. |
| One fictional scenario catalog, typed UI fixtures first, idempotent backend seed next | Proposed | Parallel fixtures would be faster to start but can drift between design and judging. Stable IDs and matching originals keep the same journey verifiable. |
| Deterministic Ask and manual review as the keyless baseline | Proposed | Hosted models or local OCR can improve input coverage and add configuration or build risk. Browser voice is optional, and supported text flows remain usable with providers unavailable. |
| Server-controlled demo sessions, explicit scoped consent, separate task transitions | Proposed | Relationship-based access is simpler to demonstrate but gives patients less control. Scope checks at every protected boundary keep delegation explicit. |
| Append-only reviewed facts and persisted discrepancy state | Proposed | Latest-document-wins would simplify retrieval but can silently erase documented history. Explicit actions, provenance and unresolved states preserve the record. |

## Phase 1 implementation · 28 November 2026 IST

| Decision | Status | Tradeoff |
|---|---|---|
| Pin Next.js 16.4.6, React 19.3.1, TypeScript 5.9.3 and Tailwind 4.3.5 | Implemented for Phase 1 | Uses the approved frontend stack. Verified npm engine and peer metadata, then validated the installed pins with production build, lint and type checking. |
| Share a typed scenario and a React reducer, with browser storage | Implemented for Phase 1 | Gives all views consistent fictional identities, reviews, consent, relationship labels and care transitions across navigation and reload. State is scoped to the browser, and the permission model is a simulation. |
| Render immutable fictional sources in the app and simulate intake through explicit samples | Implemented for Phase 1 | Keeps the source/field comparison usable without OCR or file processing. Local file selection validates basic input and provides feedback. Sample review is the route that creates demo records. |
| Present Ask output as source-linked, intent-specific views | Implemented for Phase 1 | Uses deterministic bounded language matching and shows microphone-unavailable, clarification, unsupported, restricted and discrepancy states. |
| Use the brand tokens with Georgia display typography and system UI text | Implemented for Phase 1, design review pending | The editorial heading treatment and subtle waveform anchor the stationery direction using local fonts and existing brand assets. |

## Phase 1 checkpoint · 28 November 2026 IST

| Decision | Status | Reason |
|---|---|---|
| Develop and test the backend in the Python 3.12 service image | Proposed for Phase 2 | Windows Docker CLI, Linux engine and Compose work by absolute path. Host Python 3.12 is available as an optional native debugging path. |
| Start API-backed sessions from a versioned fictional seed | Proposed for integration | Phase 1 browser state has simulated identity and consent. Keep it out of the authoritative database. |
| Keep the existing screens and move domain decisions behind a typed same-origin API | Proposed for integration | Forms, navigation and result components carry forward. The server owns scoped reads, evidence, review state and task transitions. See the [readiness and migration review](PHASE-1-CHECKPOINT.md). |

## Phase 2 foundation

| Decision | Status | Reason |
|---|---|---|
| Pinned Node and Python images, standalone Next.js and one Uvicorn worker | Implemented | Two services, with only the web service published. A named volume stores SQLite and immutable fictional originals. |
| FastAPI 0.165.0, Pydantic 2.14.4, Uvicorn 0.38.0 and test-only HTTPX 0.28.1 | Implemented | Routing, validated inputs, ASGI serving and in-container endpoint tests. Runtime and test dependency versions are pinned. SQLite and migrations use the Python standard library. |
| Same-origin workspace projection with direct checked resource endpoints | Implemented | Preserves the existing frontend without duplicating domain mutation logic. Session cookies are opaque, HttpOnly and scoped to the synthetic demo. Actor switches rotate the session. |
| Versioned seed and consent separated from relationships | Implemented | Initial caregiver consent is explicit per record kind. Relationship labels confer no access. Originals, record queries and source references use current scopes. |
| Fixture-only intake and bounded Ask | Implemented for the foundation | Seed samples exercise review, timeline and discrepancy workflows. Real file ingestion and broader vertical workflow hardening remain follow-up milestones. |

## Phase 3 Vault and Memory · 28 November 2026 IST

| Decision | Status | Reason |
|---|---|---|
| Pin pypdf 6.21.2, Pillow 13.0.0 and python-multipart 0.0.34 | Implemented | Python 3.12 packages provide BSD-3-Clause PDF extraction, MIT-CMU image decoding, and Apache-2.0 multipart parsing respectively. The existing image can use wheels without compiler or OS additions. |
| Bounded native PDF extraction and manual image/scan review | Implemented | Tesseract would add a binary, language packs, and an additional rendering path for scanned PDFs. OCR accuracy for handwriting and mixed-language prescriptions remains unvalidated. Manual review preserves originals without requiring OCR. |
| SQLite v2 migration with separate ingestion, draft, revision, and source-confirmation tables | Implemented | Preserve the Phase 2 seed and existing volume. Originals are immutable and duplicate bytes are scoped by patient. Review appends a revision inside a transaction. Corrections link to the previous review and refresh the projection. |
| Project medication history by effective date, then document date | Implemented | Upload order and medication omission do not assert changes. Explicit stops and exact-name replacements require quotes. Undated or ambiguous evidence stays visible, with separately recorded clinician-source attribution. |
| Hide incoming unreviewed files from read-only delegates | Implemented | Owners and scoped reviewers can correct assignment and extraction first. Protected detail and file reads are reauthorized. Linked care task titles are redacted when the source is outside the actor's scope. |

## Phase 4 contextual Ask and browser voice · 28 November 2026 IST

| Decision | Status | Reason |
|---|---|---|
| Use Web Speech recognition behind a small frontend provider interface | Implemented | Uses native or prefixed recognition, explicit activation, editable final text, typed fallback and lifecycle cleanup. Browser recognition can involve a remote speech service. No Parchi audio upload or dependency is required. |
| Opt-in speech synthesis with local language voices | Implemented | The spoken text is also visible. The client rechecks source access before playback and during playback. Local voices avoid initiating a provider transfer of the response. |
| Resolve kinship relative to the actor and keep scoped follow-up references server-side | Implemented | Relative roles come from the fictional family graph and custom aliases from the existing database. SQLite v3 stores selected patient, resolved scope and source IDs without saving query transcripts. Identity rotation, expiry, revocation and explicit reset clear context. |
| Keep care drafts separate from assignment | Implemented | Ask proposes a patient, assignee, task and optional source/date. The user edits and confirms before the existing Care API creates a draft. The assignment and acceptance gates carry forward. |
| Defer enhanced Sarvam STT/TTS | Deferred | Native recognition, typed fallback and deterministic Ask take priority. The optional service would add audio transport, provider consent and separate verification. No provider settings or credentials were introduced. |

## Phase 5 contextual handovers · 28 November 2026 IST

| Decision | Status | Reason |
|---|---|---|
| Add task-to-discrepancy and task-to-review links in SQLite v4 | Implemented | The additive migration retains existing tasks, consent and originals. Evidence links keep the reviewed revision and actor. Inserting a link and its audit entry uses the same transaction. |
| Authorize task ownership and medical evidence independently | Implemented | Assignment gives the caregiver a responsibility to accept. Evidence is read under current Circle permissions. Delegated task titles use standard responsibility wording to avoid disclosing medical information from free text. |
| Keep task completion, evidence linkage and clinician-source confirmation distinct | Implemented | A completed task may still have an unresolved discrepancy. Only appropriate reviewed, attributable evidence can support a clinician-source confirmation in Memory. Corrections and links preserve history. |
| Generate a scoped visit summary and print in the browser | Implemented | Use current reviewed record projections on open and again before app-initiated printing. State scope limitations on the page and make clear that printed or saved copies cannot be remotely revoked. No export storage, public sharing or PDF dependency was added. |
| Reuse bounded Ask and explicit draft confirmation | Implemented | Ask can open a summary, show a permission-checked handover or propose a contextual clarification draft. Assignment and acceptance still use the Care transitions. Native microphone and audible playback remain pending human verification. |

## Phase 6 release hardening · 28 November 2026 IST

| Decision | Status | Reason |
|---|---|---|
| Keep the evaluator guide on Home | Implemented | A collapsible guide explains the fictional workspace, keyless setup and first three actions without blocking the app. |
| Show extracted PDF text before the optional native preview | Implemented | Native PDF frames can remain dark or empty in some browser environments. The reviewer can open the source, download it or request inline rendering. Extracted text remains a review aid. |
| Separate connection errors from action errors | Implemented | A successful workspace read clears an outage indicator while retaining unrelated action feedback. Protected content is removed when workspace authorization cannot be refreshed. |
| Verify release from an isolated archive and fresh named volume | Implemented | Exercises the documented port and keyless setup using staged source. The existing review volume is preserved. |
