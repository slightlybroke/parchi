# Parchi

**Your family's health, on record.**

Care shouldn't depend on one person.

A voice-first family health prototype for the **Scaler × Wispr hackathon, “India Runs on Voice”.**

**[Watch the final YouTube demo](https://youtu.be/bEoya0y9wEQ) · [Read the pitch deck](docs/Parchi_Pitch_Deck.pdf) · [Try the walkthrough](docs/DEMO.md)**

## Why Parchi

A family often depends on one person to find prescriptions, reconstruct medical history and coordinate the next visit. When that person is unavailable, everyone else has to piece together photos, PDFs and phone calls. Parchi connects original records, reviewed history and patient-approved sharing so another caregiver can pick up a responsibility with its evidence.

## What it does

### Vault
Upload a medical PDF or image, preserve the original privately, and review extracted fields or enter them manually before confirming facts.

### Memory
Build an evidence-backed, dated health history. Corrections preserve earlier reviews, and unclear medication changes remain unresolved.

### Ask
Use supported Hindi, Hinglish or English questions through voice or text to retrieve authorized records with source links. Compare earlier prescriptions and prepare care drafts.

### Circle
Grant or revoke family access by record category. Patient consent, access requests and task acceptance are separate actions.

### Care
Draft, assign, accept and complete responsibilities with scoped handover evidence. Prepare a doctor visit summary for browser printing.

## Demo

**YouTube: [Watch Parchi in action](https://youtu.be/bEoya0y9wEQ)**

Follow the [fictional demo walkthrough](docs/DEMO.md) using the included [synthetic prescriptions](fixtures/documents/). Every family profile and medical record is fictional; do not upload real patient information.

## Screenshots

Actual release UI, using fictional records:

![Parchi family workspace](docs/screenshots/release-home-desktop.png)
![Review a document against its evidence](docs/screenshots/release-document-review-desktop.png)
![Ask Parchi](docs/screenshots/release-ask-desktop.png)

[Browse all desktop and mobile screenshots](docs/screenshots/).

## Run locally

Install Docker with Docker Compose v2, then run from the repository root:

```sh
docker compose up --build
```

Open [localhost:3000](http://localhost:3000).

**No .env file or API keys are required for the core demo.** The first build needs internet access for base images and dependencies. SQLite and private originals persist in the `parchi_data` Docker volume. `docker compose down` stops the app and retains that data.

Optional host development settings are documented in [.env.example](.env.example). For development outside Docker, use Node 24 and Python 3.12: run `npm ci`, install `api/requirements.txt`, start `python -m uvicorn api.main:app --host 127.0.0.1 --port 8000`, then run `npm run dev` in another terminal. The API defaults to `.parchi-data`; the web app defaults to the local API on port 8000.

## Architecture

A Next.js frontend proxies same-origin API requests to FastAPI. SQLite and private local document storage share a persistent volume. The server resolves demo sessions and authorizes protected reads and writes. Browser speech recognition is optional; typed retrieval and manual review keep the core experience keyless.

See [architecture, data flow and authorization boundaries](docs/ARCHITECTURE.md).

## Verification

Run the backend suite and frontend checks:

```sh
docker build -f api/Dockerfile --target test -t parchi-api-test .
docker run --rm parchi-api-test
npm ci
npm run lint
npm run build
npm run typecheck
git diff --check
```

Verified on 29 November 2026 during public release cleanup:

- Backend Docker test target: **24 tests passed** (existing Starlette test-client deprecation warning).
- `npm run lint`, `npm run typecheck`, `npm run build` and `git diff --check`: passed.
- Clean source snapshot, no .env, new Compose project and volume: both services healthy; localhost:3000, API health, synthetic workspace and runtime logos verified.
- `node tests/release-review.mjs`: nine live screens passed at 320, 390, 768 and 1440 pixels, including scoped contrast, keyboard focus and navigation checks.
- `node tests/care-smoke.mjs` and its `--restart` check: live upload, review, consent, handover, evidence, printing, revocation and persistence passed.

Earlier recorded speech integration checks passed with mocked recognition/playback; they were not rerun during this cleanup. A prior native probe reached listening without human speech. These checks are not a full accessibility or clinical validation audit.

Browser checks require installed desktop Chrome and the separate test driver:

```sh
npm install --prefix .npm-cache/browser --no-save --no-package-lock playwright-core@1.65.1
node tests/release-review.mjs
node tests/care-smoke.mjs
docker compose restart
node tests/care-smoke.mjs --restart
```

Use a fresh synthetic Compose project/volume for each independent suite; care and voice checks change records and consent. On another fresh workspace, run `node tests/voice-smoke.mjs` for mocked speech integration. `node tests/voice-smoke.mjs --native` probes native listening; it does not prove physical transcription or audible playback. To check real API recovery, set `PARCHI_TEST_COMPOSE_PROJECT` to a disposable running project and run `node tests/release-review.mjs --outage`. The test stops and restores that project's API. `PARCHI_TEST_URL` overrides the default test URL.

## Known limitations

- Demo-only identity switching deliberately lets anyone select a fictional persona. Server authorization is exercised, but this is not production authentication or healthcare security.
- All medical records and clinician-attributed sources are synthetic. The app does not authenticate clinicians.
- Speech recognition depends on browser, OS, microphone permissions and potentially a browser-managed remote service. Typed fallback remains available. Physical multilingual transcription and audible playback have not been independently validated by automated tests.
- Image/scanned documents and handwriting require manual review. Native PDF extraction recognizes limited labeled fields. Upload limits are one file, 8 MiB, 20 PDF pages and 12 million image pixels; each review records one medication event or observation.
- Ask uses bounded deterministic retrieval, without an external language model. Unsupported or ambiguous questions may require clarification or receive no answer.
- Consent changes block subsequent unauthorized reads. Already delivered, saved or printed copies cannot be recalled; visible content can remain until the next authorization refresh.
- Prototype only: no clinical diagnosis, treatment recommendations, medication substitutions or emergency monitoring. Unresolved medical questions belong with a qualified clinician or pharmacist.

## Tech stack

Next.js · TypeScript · React · Tailwind CSS · FastAPI · Python · SQLite · Docker Compose · Web Speech API. Dependency versions are pinned in the manifests and lockfile.

## Submission requirements

| Requirement | Release artifact |
|---|---|
| Public GitHub code; approximately 300+ lines of original hackathon code | [Parchi repository](https://github.com/slightlybroke/parchi); 3,372 nonblank runtime source lines, including comments, excluding dependencies and generated files |
| Docker Compose; exposed main app; startup without secrets or .env | [docker-compose.yml](docker-compose.yml), port 3000; optional [.env.example](.env.example) |
| YouTube demo no longer than three minutes | [Final demo](https://youtu.be/bEoya0y9wEQ) |
| Pitch PDF: problem/solution, target users and potential scale, dependencies/resilience, launch plan | [Parchi pitch deck](docs/Parchi_Pitch_Deck.pdf) |
| Optional live demo | Run the local Docker demo |

## License and attribution

No project license has been selected; public source availability does not grant an open-source license. [Lucide and Feather notices](docs/LUCIDE-LICENSE.txt) are retained for the interface icons. Third-party dependencies retain their respective licenses.
