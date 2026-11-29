# Architecture

Parchi runs as two Docker Compose services with no required API keys, environment file, cloud database or external AI provider.

## Runtime

```text
Browser → Next.js :3000 → /api rewrite → FastAPI :8000 (private)
                                           ├── SQLite
                                           └── private original documents
                                               Docker volume: parchi_data
```

- **Frontend:** Next.js/TypeScript, React and Tailwind, built as a standalone Node 24 application. Shared interface tokens live in `app/tokens.css`; canonical logos live in `public/brand/`.
- **Backend:** FastAPI on Python 3.12 with Uvicorn and validated Pydantic inputs. `api/main.py` defines routes; domain, ingestion, temporal history, Ask and care logic have separate modules.
- **Persistence:** SQLite from Python's standard library and private local originals under `/data`, backed by the `parchi_data` volume. Versioned migrations and idempotent fictional fixtures initialize a new workspace automatically. Originals are not served from frontend public paths.
- **Deployment:** Only port 3000 is published. Next.js forwards same-origin `/api` requests to the internal API service. Both services have health checks. Docker base images are digest-pinned; npm and Python dependencies are version-pinned. Cold builds require package/image registry access.

## Records and evidence

Upload validates byte size, file signatures, PDF pages and image pixels. A bounded worker uses pypdf for native PDF text extraction and Pillow for image parsing. Scans and image-only documents need manual entry; there is no OCR or handwriting service.

Extracted fields are untrusted proposals. Drafts do not enter Memory or Ask. Explicit review appends source-linked facts; corrections reference earlier reviews, and original bytes remain intact. Temporal projection uses documented dates and explicit actions. A medicine missing from a later prescription is never assumed stopped. Ambiguous changes stay unresolved until separately reviewed evidence supports clarification.

## Server-authoritative authorization

The server resolves the actor through an opaque, expiring demo session cookie before checking patient and record-category scopes. Identity switching rotates the session. Relationship labels do not confer access. Protected document lists, originals, timelines, Ask answers, handovers and summaries are checked server-side; unauthorized access is denied before protected content is returned. API responses use private, no-store caching.

Writes require server authorization and transition validation. Review, patient grants, task assignment, assignee acceptance and source-backed clinical confirmation are distinct actions. Task assignment grants responsibility, not medical access. Care transitions and evidence links persist with audit history. The app rechecks access before printing; saved copies cannot be revoked.

Anyone can select the fictional demo identities. These controls demonstrate the authorization model, not production identity proof, clinician authentication, encryption or healthcare compliance. A real deployment needs a separate identity, consent, security and operations design.

## Ask and voice

Ask deterministically resolves supported English, Hindi and Hinglish intents, family relationships and bounded follow-up references. Every turn rechecks access. Results cite authorized reviewed sources and distinguish uncertainty, restriction, missing evidence and unsupported requests. No LLM authorizes access or modifies state; no external LLM is integrated.

The browser Web Speech API supplies an editable transcript before submission. Recognition varies by platform and may use a browser-managed remote service; the app discloses this before recording. Parchi receives text and does not receive or store audio. Typed fallback uses the same retrieval path. Spoken summaries are opt-in, stoppable and use available local voices with renewed source access checks.

## Resilience and development

Missing speech support leaves typed input available; failed extraction leaves manual review available. API refresh failure hides the protected workspace and offers retry. Consent is rechecked on navigation, focus and periodic refresh; already delivered content cannot be recalled instantly. SQLite and original files survive container restarts on the same volume.

See [setup and verification](../README.md#verification), the [fictional walkthrough](DEMO.md), [frontend dependencies](../package.json) and [backend dependencies](../api/requirements.txt). Backend tests exercise ingestion, chronology, authorization, revocation, handovers and persistence. Browser checks exercise the live application; speech mocks do not measure recognition accuracy.
