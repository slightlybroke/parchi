# Phase 1 checkpoint and Phase 2 readiness

28 November 2026 IST. Engineering provisionally approved. Visual review pending.

## Windows toolchain findings

| Tool | Actual result |
|---|---|
| Node / npm / Git | On PATH, v24.21.0 / 11.19.0 / 2.55.0.windows.5. |
| Docker Desktop CLI and engine | The per-user CLI at `%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin\docker.exe` reached the already running Linux engine. Client and server both reported 29.8.2 outside the sandbox. |
| Compose | `docker compose version` via the absolute Docker CLI reported v5.6.0. The Compose executable is under Docker Desktop's `resources\cli-plugins`. |
| Python / Python Launcher | Both were absent from the task's PATH. The WindowsApps `python.exe` alias reported Python missing. The `py.exe` alias launched Python 3.13.15 by default. Its inventory identified PythonCore 3.12.10 and 3.13.15 under `%LOCALAPPDATA%\Programs\Python`. `py -3.12 --version` confirmed 3.12.10. |
| WSL | WSL 3.0.5.0, kernel 6.18.58.1, found in System32 and Program Files. Sandboxed status and list commands returned `Wsl/E_ACCESSDENIED`. Outside the sandbox both worked and reported the `docker-desktop` distribution running on WSL 2. |

Windows reported 24H2 build 26100.6584, CoreSingleLanguage, and an active hypervisor. The current blockers are command discovery in the task shell and sandbox access to WSL. Both planned runtimes are already available via verified executable paths in the normal Windows context. The repository has no Compose or backend files in this phase, so the engine check does not establish the application's Docker boot gate.

The existing Python Install Manager reported an automatic update to 26.4 during the requested `py list` inventory. No explicit install or Windows settings change command was run. Direct interpreter calls avoid invoking the manager for future checks.

## Recommended Windows configuration

1. Use a normal Windows PowerShell session for Docker and WSL. Use the known Docker CLI path or add its `resources\bin` to that shell's PATH for the session. Verify `docker version` and `docker compose version`. Docker Desktop already includes Compose. [Docker Desktop WSL 2 setup](https://docs.docker.com/desktop/features/wsl/) · [Compose installation](https://docs.docker.com/compose/install/)
2. If native Python debugging is useful, call `%LOCALAPPDATA%\Programs\Python\Python312\python.exe` directly, including to create a project virtual environment with `-m venv`. This bypasses the Store alias and the 3.13 launcher default. Keep global PATH and alias changes optional and subject to approval. [Python on Windows](https://docs.python.org/3/using/windows.html)
3. If the normal Windows context later loses WSL or engine access, check the existing installations and documented prerequisites before considering repair or updates. The installed WSL version meets Docker's documented minimum. [Microsoft WSL setup](https://learn.microsoft.com/en-us/windows/wsl/install) · [Docker Windows requirements](https://docs.docker.com/desktop/setup/install/windows-install/)

### Container-only backend development

Once the engine works, a pinned Python 3.12 API image can run dependency installation, migrations, FastAPI, and backend tests. For local development, mount the API source and optionally run reload inside the container. Store SQLite and originals in the API's named volume. Run tests in the API image with separate temporary storage. Use Windows Node/npm for frontend-only work. Use Compose with the same-origin web proxy for integrated checks. Host Python adds convenience for native editing and debugging, while the container covers the required backend runtime and release checks. The approved two-service topology and clean, keyless port-3000 boot gate remain in effect.

## Proposed state migration

| Current frontend surface | Retain | Change at integration |
|---|---|---|
| `app/`, `web/ui.tsx`, shared CSS and brand assets | Routes, shell layout, tokens, primitives, evidence and state presentations | Give record links and status primitives server-projected display fields. |
| `web/workspace.tsx` | Context boundary, avatar and patient picker, identity-switch presentation and loading state | Bootstrap session and family from the API. Use a server-issued demo session and server-defined actor capabilities. Clear protected view state, abort outstanding requests and ignore stale responses on session or patient change. Persist only harmless UI preferences if needed. |
| `web/demo.ts` | Use the fixture scenarios and expected transitions as test cases. Keep a client reducer only if it helps with transient UI state. | Remove the integrated browser's authoritative domain reducer, access selectors, Ask resolver and discrepancy projection. Implement those policies server-side and consume server-projected records, allowed actions, evidence and results. |
| `web/fixtures.ts` | Stable fictional IDs, narrative, original source content, expected task flow, sample prompts and presentation labels | Use an idempotent backend seed and test catalog. Remove protected record and identity datasets from the integrated client bundle. Replace compile-time fixture-only IDs with API identifiers. Promote reusable display enums into contract or view types. |
| `web/records.tsx` | Vault filters, document layout, review confirmation and timeline views | Fetch authorized lists and record metadata. Submit uploads and reviews via API. Serve original bytes through checked source endpoints. Render server review status and persisted discrepancies. |
| `web/screens.tsx` | Home composition, Ask input, result cards, typed fallback and result categories | Use scoped server data for Home. Keep the `AskResult` discriminant as a view contract, map API responses into result views, and carry only authorized evidence references. |
| `web/collaboration.tsx` | Circle forms, task list/detail, explicit transitions and history styling | Use API responses for scopes, relationships and task capabilities. Session determines the actor. Fetch current state after writes. Render restriction or conflict if a stale action is rejected. |

### Sequence and gates

1. **Phase 2 foundation.** Establish same-origin session/family and health contracts, API persistence, and idempotent synthetic seed. Verify clean boot. Treat the old `parchi-phase1-v1` browser snapshot as disposable demo state. Start integrated sessions from seed instead of importing local reviews, consent, task actions or actor identity.
2. **Phase 3 records.** Switch Vault, Review and Memory together at their existing routes. Separate document metadata, originals, extraction proposals and append-only reviewed events. Use server IDs and review provenance. Check permissions before queries and file reads.
3. **Phase 4 Ask and Circle.** Replace local intent resolution and authorization with validated server results. Keep the existing structured rendering. Confirm expiry and revocation across direct links, search results, evidence and requests already in flight. Use scoped responses and private no-store caching policy.
4. **Phase 5 Care.** Replace local task actions with server-validated transitions. Recheck the actor, access and expected previous state in the transaction. Return authoritative task and audit history. Verify retries, competing actions, wrong assignee, revoked source links and persisted completion across restart.

Use a thin typed same-origin API boundary with separate request, response and view models. Keep form drafts and filters in React. Derive the displayed state from confirmed API responses, refresh affected views after writes and avoid committing a successful-looking local transition before the server confirms it. Keep the Phase 1 fixture experience available on this checkpoint for design review.
