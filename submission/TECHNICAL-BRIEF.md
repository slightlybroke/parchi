# Parchi · Technical brief

## Runtime and dependencies

The standalone Next.js 16.4.6 app runs on Node 24 with React and React DOM 19.3.1. It uses TypeScript 5.9.3, Tailwind and its PostCSS adapter 4.3.5, and lucide-react 1.82.0. The Node and Python 3.12 base images are digest-pinned. See the [frontend manifest](../package.json), [npm lockfile](../package-lock.json), [web Dockerfile](../Dockerfile) and [API Dockerfile](../api/Dockerfile).

The same-origin `/api` rewrite routes requests to a private FastAPI 0.165.0 service with Uvicorn 0.38.0 and Pydantic 2.14.4. The runtime includes pypdf 6.21.2 for native PDF text, Pillow 13.0.0 for image parsing and python-multipart 0.0.34 for upload handling. SQLite comes from Python's standard library. Original files and SQLite share the persistent `parchi_data` named volume. The versioned manifests inventory platform types, lint tooling, pinned Python transitives and test-only packages. Automated browser checks use a separately installed playwright-core 1.65.1 and Chrome. See the [Python runtime pins](../api/requirements.txt), [Python test pins](../api/requirements-test.txt) and [verification setup](../README.md#verify-microphone-and-spoken-playback).

From the repository root with Docker running, `docker compose up --build -d --wait` serves the main app on port 3000. A cold build requires access to images and package registries. App startup requires no API keys, environment file, cloud database or host Python. Compose publishes only the web port. See [Compose](../docker-compose.yml).

## Data and behavior

- Server-controlled, selectable demo sessions resolve the actor before access checks for records, originals, Ask, handovers and summaries. Grants are category-scoped. Writes such as review, grant and task transitions use explicit controls and server validation.
- Intake validates file types and bounds size, pages and pixels. A bounded extraction worker proposes labeled fields. Drafts remain outside Memory and Ask. Confirming a review appends evidence-linked facts and corrections retain the history. Source chronology and explicit documented actions drive temporal projection.
- Ask is deterministic. It authorizes the resolved patient and scope before lookup, keeps bounded session-local follow-up references, rechecks access on each turn and can return clarification, conflict, restriction, empty or unsupported states. There is no external language model.
- Recognition uses browser Web Speech and may depend on a browser-managed remote service. Permission denial, missing input, no speech, unsupported browsers and network failures leave typed Ask available. Spoken summaries use available local voices on explicit request. A service outage in the Parchi API is distinct from speech failure. The UI hides protected content when refresh fails, offers recovery, and restores content on successful reauthorization.
- Care state and evidence links persist. Completion changes accountability. Recording source-backed clinical clarification is a separate action. The app rechecks scope before browser print.

## Verification carried forward from Phase 6

| Recorded command | Result |
|---|---|
| `docker compose up --build -d --wait` on an isolated snapshot | Both services healthy, HTTP 200 on the main app, fictional workspace loaded with no keys or environment file. |
| `docker build -f api/Dockerfile --target test -t parchi-phase6-test .` and `docker run --rm parchi-phase6-test` | 24 tests passed. Existing Starlette test-client deprecation warning. |
| `npm run lint`, `npm run build`, `npm run typecheck` | Passed. |
| `node tests/release-review.mjs` | Nine live screens at 320, 390, 768 and 1440 px, scoped layout, focus and contrast checks, 18 screenshots. |
| `node tests/release-review.mjs --outage` | Real API stop and recovery passed after correcting the first assertion to target the workspace banner. |
| `node tests/care-smoke.mjs` | Live upload, review, grant, handover, clinician-source confirmation, updated Ask, print-path PDF and revocation. |
| `docker compose restart` and `node tests/care-smoke.mjs --restart` | Original bytes, task, evidence link and confirmation persisted. |
| `node tests/voice-smoke.mjs` | Mocked speech integration, editable transcript, error handling, text fallback and live API authorization passed. |
| `node tests/voice-smoke.mjs --native` | Chrome enumerated three inputs and reached listening with permission. The probe supplied no human speech or fake audio. |

These are recorded release results. Phase 7A checks cover the documentation and repository snapshot. Physical transcription, audible playback, evaluator-browser PDF checks and human visual acceptance remain open. See the [release report](../docs/RELEASE-REPORT.md).
