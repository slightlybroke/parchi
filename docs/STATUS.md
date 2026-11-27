# Current project status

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

## Update template
- Date / phase:
- Completed:
- Files changed:
- Commands and actual results:
- Known limitations and risks:
- Next smallest milestone:
