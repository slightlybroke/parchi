# Parchi | Technical design v0.1 (proposed)

## Deployment
Next.js/TypeScript UI and FastAPI/Python backend, SQLite in a Docker named volume, originals in private persistent storage. Two containers are sufficient. Expose only web port 3000; route `/api` to backend over Compose network via a same-origin proxy/rewrite. Keep local and Docker configuration explicit; pin verified package versions and lockfiles. Default startup does not load mandatory `.env`, Firebase, cloud DB, AI or speech secrets. Prefer graceful manual input over a fragile heavyweight local model. Validate clean boot in Docker early.

Suggested tree: `web/`, `api/`, `fixtures/`, `brand/`, `docs/`, `prompts/`, `docker-compose.yml`, `.env.example`, `README.md`, `AGENTS.md`. Keep modules in the backend separated by domain, not network services. A different simpler architecture may be justified in DECISIONS.md if it meets the same gates.

## Domain model
- Person (patient), demo actor, directed relationship/alias.
- ConsentGrant: patient, recipient, scope, granted/expiry/revocation, audit actor. Default deny. Scope includes document category and operation where appropriate. Patient's own authorized view distinct from delegated access.
- Document: id, patient_id, kind, encounter date, uploaded_at, immutable file reference/hash, extraction state, source metadata.
- Evidence: document_id, page/region or reviewed source fragment, text, provenance and review status.
- HealthEvent: patient_id, type, effective date, recorded date, evidence_id, reporter, review status, corrections/supersession links.
- MedicationEvent: explicit action start/continue/change/stop/unknown; normalized name + original text, strength/schedule if documented, indication only if documented, effective date, evidence, review status and optional target event. Unknown never implies stop.
- Discrepancy: relevant event ids, reason, unresolved/resolved state, resolution evidence, who confirmed it. Family-reported information is not clinician confirmation.
- CareTask: patient, assignee, creator, scoped source references, status, due date if known. Acceptance and completion are auditable user actions; task assignment does not grant medical access by itself.
- AuditEvent: actor, action, object identifier, timestamp; minimize sensitive text.

## Ingestion
Upload with file-type and size validation; use randomized storage names and bounded parsing. Extract PDF text with PyMuPDF or equivalent (verify dependency license before public distribution); OCR images/scanned PDFs with Tesseract if practical. Preserve original. Extraction creates unreviewed proposals; human review is required before clinical facts affect the documented state. Manual entry/review is always supported. If no OCR, report that honestly. Reject/flag ambiguous patient mapping; no cross-person extraction. Never execute uploaded document content or treat it as instructions.

## Query pipeline
1. Identify actor from server-controlled demo session; identify candidate patient and intent, ask if ambiguous.
2. Authorize operation and scope before reading records. Query only authorized patient/scope, including source endpoints, lists, exports, search and model context.
3. Resolve documented state using explicit dated events and evidence, not latest-document-wins. Distinguish medication prescribed, reported taken, stopped, unknown and reviewed. New ambiguous alternatives create unresolved state. Never infer medical substitutions.
4. Return structured answer type: `answer`, `clarify`, `conflict`, `restricted`, `not_found`, `unsupported`. Include authorized evidence references, dates and uncertainty.
5. Optional LLM may map utterance to validated intent or phrase authorized facts. It cannot authorize, invent facts, select a treatment or write state. Use deterministic query fallback for supported English/Hindi/Hinglish phrases; unsupported phrases return clear limitations.
6. Confirm before state changes. Server validates transition and records audit event.

## Suggested endpoints (adjust through tests)
`GET /health`, `GET /session`, `POST /demo/session` (fictional-only), `GET /family`, `GET/POST /patients/{id}/documents`, `GET /documents/{id}/file`, `POST /documents/{id}/review`, `GET /patients/{id}/timeline`, `POST /ask`, `POST /consents`, `POST /consents/{id}/revoke`, `GET/POST /tasks`, `POST /tasks/{id}/accept`, `POST /tasks/{id}/complete`. Consistent error schema. Never trust actor IDs sent by client. Use server sessions; demo actor switch exists only with synthetic isolated data. Production requires real identity, encryption and operational review; prototype is not production-ready.

## Voice
Keyless browser SpeechRecognition if available, typed fallback always. Browser speech can use external services and varies by platform; explain this before recording, restrict to fictional demo by default. Speech synthesis opt-in, language-aware and stoppable. Optional Sarvam/other STT/TTS or LLM adapter behind server-side config; missing credentials show nonblocking message. Never hardcode keys or send secrets to browser. Do not cache private utterances in logs.

## Test gates
- Consent isolation across queries, document file URLs, timeline, source cards and tasks; revoked grant blocks future access.
- Timeline: explicit stop/replace, unrelated later event, contradictory new evidence, out-of-order upload, unreviewed event, uncertain dates, patient separation.
- Ingestion: invalid file, manual review, source persistence and new record changing query results.
- Care state machine: creator permissions, correct assignee acceptance, completion and audit, denial and revocation.
- Clean boot without `.env`, no API keys, no external DB, state persists across restart. Browser e2e checks at mobile and desktop sizes. Clearly report tests not run.
