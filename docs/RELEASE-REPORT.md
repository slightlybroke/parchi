# Phase 6 release review

## Startup and resilience

The release gate uses a Git archive of the staged application in an isolated directory, a new Compose project and a new named volume. This excludes the developer's dependency directories, environment files and other untracked state. The default configuration publishes port 3000 and leaves FastAPI on the internal network. No host Python, manual database setup or application credentials are needed. The first image build pulls packages and base layers. Both Dockerfiles pin their base image digests, the frontend uses `npm ci`, and Python dependencies are version-pinned. The original review volume was preserved.

`docker compose up --build -d --wait` built both images in the isolated snapshot under a fresh project name. Both containers became healthy, the main page returned HTTP 200, and the browser loaded the fictional family using the same-origin API. The first isolated build took about 72 seconds in the npm install step. The final build reused dependency layers. No additional runtime image or asset dependencies were added.

The workspace requests fresh authorization on navigation, window focus and a 15-second interval while visible. A failed workspace refresh removes the protected view. A subsequent successful refresh clears the outage banner. The print button checks authorization again before opening the print dialog.

## Privacy and security review

| Surface | Existing control and scope |
|---|---|
| Demo identity | Server-side opaque sessions with HttpOnly, SameSite cookies, session rotation and expiration. Synthetic roles are intentionally selectable. A write requires the same-origin app's custom request header. This is a demo boundary, not real authentication. |
| Vault and downloads | Checks patient and record-category access server-side before projecting metadata or opening a private file. Typed identifiers and canonical database IDs determine the storage path. Files are not hosted under public paths. Only the web service publishes a host port. |
| Incoming documents | The server bounds multipart bytes and validates signatures and parsers. PDFs have page limits. Images have pixel limits. The extraction worker has a timeout, a concurrency limit, and memory and CPU bounds in the Linux container. Scans and images use manual review. |
| Derived facts and consent | Memory, Ask, handovers and visit summaries use authorized reviewed records. Follow-ups recheck access. Unreviewed documents stay hidden from read-only delegates. Task assignment conveys a duty and no document permission. Delegated task labels avoid exposing medical free text. |
| Stale and in-flight data | Identity and detected scope changes unmount protected result views, cancel pending requests and stop playback. Blob URLs are revoked on preview cleanup. A background consent change can remain visible until refresh, and a response already delivered or a copy already saved cannot be recalled. New protected requests are checked by the server. |
| Caching and logging | Protected API responses send `Cache-Control: private, no-store`. Original file bytes and Ask queries are not written to request logs. API access logging is disabled. Browser speech may use an external service. The app discloses this before recording and never receives or stores audio. |

The tracked-artifact review found only generated fictional medical PDFs, source and intentional screenshots among the release artifacts. A filename and content pattern scan found no environment file, credential material, database or voice recordings. This is a scoped repository inspection. The project has no owner-selected license on record. Confirm publication terms before making it public. Upstream package terms remain in their distributions. The [Lucide and Feather license](LUCIDE-LICENSE.txt) covers icons used in the interface and shown in captures.

## Domain verification

The existing 24 backend tests cover byte-preserving ingestion and restart, draft isolation, chronological projection, explicit changes with evidence, omission, unresolved discrepancies, separate clinician confirmation, cross-patient denial, consent revocation, scoped summaries and handovers, and explicit draft and task transitions. Docker's test run emitted the existing Starlette test-client deprecation warning.

| Command | Result |
|---|---|
| `docker build -f api/Dockerfile --target test -t parchi-phase6-test .` and `docker run --rm parchi-phase6-test` | 24 passed. Backend source was unchanged during the visual polish. |
| `npm run lint`, `npm run build`, `npm run typecheck` | Passed. |
| `node tests/release-review.mjs` | Nine live screens at 320, 390, 768 and 1440 pixels. Checked horizontal overflow, selected text contrast, keyboard focus and skip link, navigation targets, empty search and long text. Captured 18 final screenshots at 390 and 1440 pixels. |
| `node tests/care-smoke.mjs` | Actual PDF upload and review, Circle consent, handover and completion, clinician-source confirmation, updated Ask, browser-generated PDF, and denial after revocation. |
| `docker compose restart` and `node tests/care-smoke.mjs --restart` | The original PDF matched the uploaded bytes. The completed task, evidence link and clinician confirmation persisted. |
| `node tests/release-review.mjs --outage` | A real stop of the FastAPI container hid protected content. Docker restored the backend and the browser recovered without the old banner. The first test assertion counted the framework's route announcer. The corrected assertion checked the workspace banner and passed. |
| `node tests/voice-smoke.mjs` | Mocked recognition and playback passed on a separate fresh Compose volume. Covered denial, capture error, network error, no speech, typed fallback, editable transcript, contextual source and care requests, playback lifecycle and revocation against the live API. |
| `node tests/voice-smoke.mjs --native` | Native Chrome reported three input devices and reached listening with granted permission. No human speech or fake audio was supplied. Physical transcription and audible playback remain unverified. |

The first visual pass showed Chrome's headless PDF frame could remain blank even though the original and extracted text loaded. The release view makes that frame optional and keeps extracted text and the original link immediately available. Screenshots show the actual release UI. The layout and contrast checks are scoped and do not constitute a full accessibility audit.

## Contribution history

| Checkpoint | Original implementation |
|---|---|
| `60a4a8c` | Responsive workspace and synthetic evaluator flows. The earlier `f943065` commit pins the frontend manifest. |
| `328ffc0` | Compose, persistent SQLite, private originals, demo authorization and authoritative tasks. |
| `b1e4941` | Bounded ingestion, extraction, append-only review and temporal medication projection. |
| `cf3a7ab` | Deterministic contextual Ask across supported languages and browser voice interaction. |
| `5a9e1b4` | Evidence-linked care handovers and scoped browser-print summaries. |
| Phase 6 | Evaluator guidance, recovery and preview polish, release walkthroughs and reproducible browser review. |

## Manual acceptance and submission

Physical microphone transcription and audible playback are pending. Use the [manual voice protocol](../README.md#verify-microphone-and-spoken-playback) in a supported browser. Speech mocks exercise browser integration only. Browser and operating-system voice availability varies. Parchi handles a limited query vocabulary and one medication event or observation per review. It does not establish current treatment, certify a clinician's confirmation or provide a production health-record boundary.

Complete the [release checklist](../RELEASE-CHECKLIST.md) before publishing. The public repository, demo video and pitch PDF remain submission assets to prepare and approve. Confirm any development-use evidence for Wispr Flow with the project owner.
