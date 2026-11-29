# Current project status

## Demo personalization · 29 November 2026 IST

- Changed the fictional primary caregiver's visible name to Shubham and initials to S in the frontend and fresh seed. Preserved `anika` IDs, kinship mappings, authorization, tasks, events, other family members including Rohan, and all medical originals. No dependencies, architecture or features changed.
- Updated README, demo walkthrough, narration and product brief. The narration identifies founder Shubham's personal inspiration and explicitly distinguishes the fictional family and medical records. Existing volumes are not migrated; recording instructions require a fresh isolated rehearsal.
- `npm run lint`, `npm run build` and `npm run typecheck` passed. `docker build -f api/Dockerfile --target test -t parchi-personalization-test .` followed by `docker run --rm parchi-personalization-test` passed all 24 tests, including fresh-seed name/ID assertions and restart coverage. The first run exposed an incorrect new test endpoint (`/session` has no family); corrected it to `/workspace` and reran successfully. The existing Starlette/HTTPX deprecation warning remains.
- `docker compose -p parchi-personalization up --build -d --wait --wait-timeout 90` created a fresh volume and healthy services on port 3000 without keys or an environment file. `node tests/release-review.mjs` passed nine screens at 320, 390, 768 and 1440 px and refreshed all 18 release screenshots. Visually inspected desktop/mobile Home and mobile handover for the new name. [Desktop Home](screenshots/release-home-desktop.png) · [Mobile Home](screenshots/release-home-mobile.png) · [Handover](screenshots/release-handover-mobile.png).
- `node tests/care-smoke.mjs` passed the live assignment, acceptance, source, confirmation, print and revocation workflow. After stopping that project, `docker compose -p parchi-personalization-voice up --build -d --wait --wait-timeout 90` created a second fresh volume; `node tests/voice-smoke.mjs` passed with mocked speech and the live API. Physical speech and audible playback remain unverified by this checkpoint.
- Compared the seed structurally against HEAD: only the caregiver's three display fields differ. Medical original files and domain/policy implementation have no diff. Docker required its per-user absolute executable path and permission to reach the local engine. Test projects were stopped with volumes retained so port 3000 is free for the recording rehearsal.
- Scope complete: local demo-personalization checkpoint only. No push, deployment or publication. Video recording and remaining submission work remain separate.

## Phase 0 · 28 November 2026 IST

- Completed the context review, including the brand SVGs, and prepared the [implementation plan](IMPLEMENTATION-PLAN.md) for approval. Recorded proposed decisions in [DECISIONS.md](DECISIONS.md).
- Files changed during Phase 0 are `docs/IMPLEMENTATION-PLAN.md`, `docs/DECISIONS.md` and `docs/STATUS.md`.
- `git status --short`, `rg --files --hidden -g '!.git'` and `git log -1 --oneline` confirmed an initialized repository, an untracked context pack and no commits. No application scaffold exists.
- Tool discovery and version checks found Git 2.55.0.windows.5, ripgrep 15.2.0, Node v24.21.0, npm 11.19.0 and pnpm 11.25.0. VS Code and curl commands are present. Python, the Python launcher, uv and Docker were absent from PATH. `docker compose version` and `docker info --format '{{.ServerVersion}}'` returned command-not-found. `wsl --list --quiet` returned `Wsl/E_ACCESSDENIED`.
- No installations, application code, build, application tests or provider setup in this phase. The Docker startup gate remains unverified.
- Next milestone after Phase 0 approval is the navigable, responsive design prototype with fictional fixtures. Engineering foundation follows design approval.

## Phase 1 · 28 November 2026 IST

- Implemented Home, Vault and document preview, Review, Memory, Ask, Circle, and Care with shared brand tokens, responsive navigation, typed fixtures and a client-side reducer. Browser storage retains demo identity, confirmed reviews, consent and task history across reloads.
- The golden journey uses the fictional 27 and 28 November prescriptions. Review updates Memory and Ask. Papa can grant or revoke Rohan's prescription scope. An unclear new record shows both authorized sources and an unresolved state. Care supports explicit draft, assignment, acceptance, completion and cancellation.
- Simulated functionality includes identity, consent enforcement, extraction and intent parsing. The microphone displays the typed fallback. The file chooser validates basic input and sample selection drives review. This phase requires no backend, Docker, API keys or environment file.
- `npm run build`, `npm run typecheck` and `npm run lint` passed. The initial run surfaced the npm scaffold's CommonJS setting and a handler named like a React Hook. Both were corrected before verification.
- Next production server and installed Chrome were used for interactive QA with a temporary Playwright Core driver. The walkthrough exercised search, invalid-file feedback, review confirmation, timeline updates, English/Hindi/Hinglish Ask results, access request/grant/revocation, direct source denial, discrepancy, wrong-assignee denial, task handover/history, reload and the keyboard skip link. The responsive pass checked eight views at 320, 390, 768 and 1440 px and exercised the mobile Records switch to Memory.
- Screenshots: [desktop Home](screenshots/home-desktop.png), [desktop Review](screenshots/document-review-desktop.png), [desktop discrepancy](screenshots/ask-discrepancy-desktop.png), [mobile Home](screenshots/home-mobile.png), [mobile Ask](screenshots/ask-mobile.png).
- The manifest and lockfile are in local commit `f943065`. The frontend and review artifacts are in the working tree for human design review.
- Next gate is human design approval. The Phase 2 backend and Docker work has not started.

## Phase 1 checkpoint · 28 November 2026 IST

- Engineering provisionally approved. Visual review pending. Preserved the frontend and the earlier manifest commit `f943065`. The checkpoint includes the application, fictional scenario, required context and five review screenshots.
- Audited tracked, staged and ignored paths, scanned source for common credential signatures and reviewed synthetic fixtures and screenshot content. Build outputs, dependency directories, local tooling caches and environment files are excluded. Omitted the unused duplicate public inverse mark and retained its canonical brand asset.
- Checkpoint reruns of `npm run build`, `npm run lint`, `npm run typecheck` and `git diff --cached --check` passed.
- Windows diagnostics confirmed Node 24.21.0, npm 11.19.0, Git 2.55.0.windows.5, Docker CLI and live Linux engine 29.8.2, Compose v5.6.0, WSL 3.0.5.0 and off-PATH Python 3.12.10 and 3.13.15. WSL runtime checks require the normal Windows context. The Python Install Manager reported an automatic update to 26.4 during runtime inventory.
- See the [checkpoint and migration review](PHASE-1-CHECKPOINT.md) for executable paths, recommended configuration and the frontend-to-API handoff. Phase 2 remains pending approval.

## Phase 2 · 28 November 2026 IST

- Added the two-service Compose foundation, pinned image and Python dependencies, FastAPI routes, SQLite migration and idempotent synthetic seed, persistent private originals, server-owned demo sessions, scoped consent, append-only review events, discrepancies and task audit history.
- Replaced the browser domain reducer with a typed same-origin API client. Vault, Memory, Ask, Circle and Care use server-confirmed changes and scoped projections. Preserved layouts, navigation and brand assets. Old browser demo state is ignored. The file picker and field extraction remain illustrative, and the microphone offers typed fallback.
- `npm run lint`, `npm run build` and `npm run typecheck` passed. The Python 3.12.16 test image ran five automated API tests successfully. Starlette emitted an HTTPX compatibility deprecation warning from the test-only dependency.
- `docker compose up --build -d --wait` and a fresh named Compose project both reached healthy web and API services without a `.env`. Chrome reached the main screen on port 3000, reviewed seeded samples, exercised scoped Ask and direct source reads, and completed a task. Out-of-scope reads and a revoked source were denied. Public original and database paths served no private bytes. Chrome also checked Home at 390 and 1440 px and verified the unavailable-service retry without a local fallback.
- Restarted both containers with `docker compose -p parchi-phase2-review restart`. Verified the reviewed event, private original and completed care handover before and after restart. The review instance retains the fictional test changes.
- Remaining scope includes bounded PDF/image ingestion, richer review and correction behavior, and later workflow hardening. Next proposed milestone is Phase 3 Vault and Memory. Stop for review.

## Phase 3 · 28 November 2026 IST

- Vault accepts bounded multipart PDF, JPEG and PNG uploads with server-checked access, signature and format validation, per-patient hash deduplication, and private originals. The 27 and 28 November convenience samples go through the same intake. Existing Phase 2 originals and tasks survived the SQLite v2 migration.
- PDF text and structured proposals remain separate from drafts and append-only reviews. Review records source dates and quotes, accepts manual entries, flags identity and date mismatches, and supports corrections. Images and scans use manual review. The Docker image includes pypdf, Pillow and python-multipart, with no OCR or external service required.
- Memory and Ask project explicit dated events, preserve history across corrections, and show unresolved evidence and separately recorded clinician-source attribution. An authorized reviewer can draft a source-linked clarification task. The scope remains one medication event or observation per review.
- `docker build -f api/Dockerfile --target test -t parchi-phase3-test .` and `docker run --rm parchi-phase3-test` passed all 13 tests on Python 3.12, including the five existing baseline scenarios. HTTPX still emits the existing test-only deprecation warning. `npm run lint`, `npm run build`, and `npm run typecheck` passed.
- Chrome on the actual Docker app at port 3000 uploaded independent fictional PDFs from disk, inspected extraction, saved a draft, corrected and reviewed the data, verified timeline and scoped Ask/source reads, generated a discrepancy from the second upload, and verified denial after revocation. A separate fresh Compose project passed the original sample and linked care handover journey.
- `docker compose -p parchi-phase3-review up --build -d --wait` reached healthy web and API containers without a `.env` or API keys. The same-volume recreation preserved the uploaded PDF byte-for-byte, its reviewed event and the discrepancy.
- Stop for Phase 3 review. Phase 4 voice and Ask/Circle work has not started.

## Phase 4 · 28 November 2026 IST

- Added explicit native and prefixed Web Speech recognition, Hindi/Hinglish and English (India) language choices, interim and editable final text, stop and cancel, and typed fallback. Parchi receives text queries and stores no audio. Browser recognition can use a remote speech service.
- Added actor-relative alias resolution, reviewed source lookup, previous and original follow-ups, structured comparison, and editable care drafts. Session context stores scope and authorized source references. Revocation and identity changes invalidate results, and each turn rechecks access. Local-voice playback is opt-in and rechecks access before and during playback.
- `docker build -f api/Dockerfile --target test -t parchi-phase4-test .` and `docker run --rm parchi-phase4-test` passed all 19 backend tests, including 13 earlier cases. Frontend `npm run lint`, `npm run build`, and `npm run typecheck` passed. SQLite v3 migration preserved Phase 3 uploaded originals.
- `docker compose -p parchi-phase4 up --build -d --wait --wait-timeout 90` reached healthy web and API services on port 3000. Startup used no .env or API keys. The running review volume contains only synthetic smoke-test changes.
- `node tests/voice-smoke.mjs` passed using mocked browser speech against the live Compose app. It covered recognition errors and fallback, editable text, playback controls and cancellation, real PDF upload and review, previous and comparison turns, a discrepancy, explicit draft confirmation and handover, and voice/text denial after revocation.
- `node tests/voice-smoke.mjs --native` attempted native Chrome capture with browser permission, without fake audio or human speech. Chrome enumerated three input devices and returned an audio-capture error. Live transcription and audible playback remain unverified. [Manual microphone and playback steps](../README.md#verify-microphone-and-spoken-playback) are available. Sarvam was deferred.
- Stop for Phase 4 review. Phase 5 has not started.

## Phase 5 · 28 November 2026 IST

- Care shows a task-linked handover with current evidence access, discrepancy status, linked review revisions and a Circle request path. Assigning and accepting a task leave record permissions unchanged.
- Memory links discrepancies to their clarification tasks. Caregivers can link reviewed evidence after accepting the task. Task completion and evidence linkage leave clinical confirmation to the existing source-backed Memory workflow.
- Care and contextual Ask open a print-friendly, authorized doctor visit summary. Ask also previews appointment handovers and offers editable clarification drafts with explicit confirmation. No packages or external AI or speech providers were added.
- The Docker backend suite passed 24 tests, including all 19 prior tests. The live browser smoke exercised the new workflow at mobile width, generated a browser PDF, and verified handover and print denial after revocation. The existing Phase 4 synthetic volume migrated to SQLite v4 with uploads, reviewed records, consent, tasks and audit history intact.
- `npm run lint`, `npm run build` and `npm run typecheck` passed. `docker compose -p parchi-phase5 up --build -d --wait --wait-timeout 90` started both services healthy without an `.env` or API keys. The main screen returned HTTP 200 on port 3000.
- `node tests/care-smoke.mjs --restart` verified the linked evidence, completed task, clinician confirmation and original PDF bytes after both containers restarted. `node tests/voice-smoke.mjs` passed against a separate fresh Compose volume with mocked browser speech and live upload, Ask, task and consent operations.
- Context remains limited to one task-linked handover, with at most one automatically surfaced recent authorized reviewed observation. Source review and clinician confirmation still require an authorized reviewer. Physical microphone transcription and audible playback remain pending manual verification.

## Phase 6 · 28 November 2026 IST

- Added a collapsible first-run demo guide on Home. Made the native inline PDF viewer optional after the visual review and fixed a stale service banner after API recovery. Feature scope, runtime dependencies and Compose defaults stayed in freeze.
- Built both images from an isolated Git archive with a fresh Compose project and volume. The default port returned HTTP 200 without `.env`, application keys or database initialization. Both services became healthy. The Phase 5 review volume was preserved.
- All 24 backend tests, `npm run lint`, `npm run build` and `npm run typecheck` passed. The live golden care workflow, authorized printing, revocation, actual API outage and recovery, and restart persistence passed. See the [release report](RELEASE-REPORT.md).
- Reviewed nine screens at 320, 390, 768 and 1440 pixels. Captured 18 final screenshots at 390 and 1440 pixels in `docs/screenshots/`. Tested speech controls with mocks against the live API. Native Chrome began listening without human speech. Physical transcription, audible playback and human visual acceptance remain open.
- Updated the evaluator README and documented original contributions, prototype privacy limits and submission requirements. Stop for human acceptance. The owner must still decide licensing and approve any publication.

## Phase 7A · 28 November 2026 IST

- Verified the initial worktree was clean at approved candidate `0dac5de65d516d07be80239ccfe2cbde5c606798`. Prepared the [submission materials](../submission/SUBMISSION-CHECKLIST.md) and updated the [release checklist](../RELEASE-CHECKLIST.md) as a documentation-only follow-up.
- Inspected tracked artifacts and repository-relative documentation links. Counted 3,372 nonblank runtime source lines and 1,060 nonblank verification and fixture-generator lines at the candidate. See the [reproducible method](../submission/HACKATHON-CONTRIBUTIONS.md#reproduce-the-source-count).
- The technical brief carries forward Phase 6 verification. Phase 7A did not rerun the engineering suite. Physical transcription, audible playback, evaluator-browser PDF checks and human visual acceptance remain open.
- Stop after preparation. Licensing, Git metadata visibility, publication approval, Wispr Flow evidence, recording, final pitch PDF and final link checks are pending. See the [link placeholders](../submission/LINKS.md).

## Update template
- Date / phase:
- Completed:
- Files changed:
- Commands and actual results:
- Known limitations and risks:
- Next smallest milestone:
