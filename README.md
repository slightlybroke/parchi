<img src="brand/wordmark.svg" width="160" alt="Parchi logo">

# Parchi · पर्ची

**Your family's health, on record.** Care shouldn’t depend on one person.

When one person holds the family’s prescriptions, appointment notes and care plans, everyone else relies on them to find the right record. Parchi helps a family pass on a responsibility with the patient’s permission and a link to the original evidence. When records disagree, it shows the discrepancy and leaves the clinical question open.

## Start the fictional demo

Parchi was inspired by founder Shubham's personal experience managing family healthcare information. The demo caregiver uses his first name; all family profiles and medical information shown here are fictional, not his family's records.

With Docker running, enter one command from the repository root:

```sh
docker compose up --build -d --wait
```

Open [localhost:3000](http://localhost:3000). Compose starts Next.js and a private FastAPI service and seeds a persistent SQLite volume with fictional records. Setup requires no environment file, API keys or host Python. Use **Demo identity** to switch roles. Anyone with access to this synthetic demo can switch personas. Keep real patient information out of Parchi.

## Explore the workspace

| Area | What to try |
|---|---|
| Vault and Memory | Review an uploaded fictional PDF against its original, then find the dated event and any discrepancy. |
| Ask Parchi | Type or speak a supported question, follow up about an earlier prescription, and open the evidence. |
| Circle | Switch demo roles and grant or revoke access by record category. |
| Care | Assign and accept a handover, link reviewed clarification evidence and prepare a visit summary for printing. |

[Desktop Home](docs/screenshots/release-home-desktop.png) · [Mobile Ask](docs/screenshots/release-ask-mobile.png) · [Document review](docs/screenshots/release-document-review-desktop.png) · [Handover](docs/screenshots/release-handover-mobile.png) · [Visit summary](docs/screenshots/release-doctor-summary-desktop.png)

![Parchi Home on desktop](docs/screenshots/release-home-desktop.png)

## How it runs

The Next.js and TypeScript frontend uses a same-origin `/api` proxy. FastAPI owns the fictional sessions, authorization, ingestion, reviewed records, deterministic Ask results and care state. The API is internal to Compose. SQLite and private originals share a persistent named volume. PDF text extraction and typed Ask work without a provider account.

### Lifecycle and troubleshooting

```sh
docker compose logs --tail=100 web api
docker compose exec api python --version
docker compose restart
docker compose down
```

`docker compose down` keeps the database and originals. A fresh rehearsal can use `docker compose -p parchi-rehearsal up --build -d --wait` after stopping the instance on port 3000. To reset that disposable rehearsal only, first confirm the project and volume with `docker compose -p parchi-rehearsal ps` and `docker volume ls --filter label=com.docker.compose.project=parchi-rehearsal`. Then run `docker compose -p parchi-rehearsal down --volumes` and start it again. The reset erases that project's uploads, reviews, tasks, consent and sessions.

For the personalized recording, use a fresh rehearsal volume: the primary caregiver displays as **Shubham**, with the stable internal ID `anika`. Existing seeded volumes retain their stored profile names; this display-only checkpoint does not migrate them. Keep earlier review volumes intact.

For direct frontend development, use Node 24 with `npm ci` and `npm run dev`. Run the API separately and set `PARCHI_API_ORIGIN` in that shell if it differs from `http://127.0.0.1:8000`. The default Compose API stays internal. `.env.example` documents optional host settings. A frontend with an unavailable API shows a retry state.

### Checks

```sh
npm run lint
npm run build
npm run typecheck
docker build -f api/Dockerfile --target test -t parchi-api-test .
docker run --rm parchi-api-test
```

## Review the golden journey

1. As **Shubham**, open **Vault → Add record**. Upload [demo-upload.pdf](fixtures/documents/demo-upload.pdf) from disk, or select **Use 27 Nov sample** for the existing demo. Compare the original and extracted fields, save a draft if needed, then confirm the review. Open the entry in **Memory**.
2. Switch to **Papa**, open **Circle**, and grant **Rohan** read access to **Prescription**. Switch to **Rohan**, open **Ask**, and submit “Papa ki BP ki dawai.” Open the source from the result. Try this before granting access or after revoking it to see the restricted state.
3. As **Shubham**, upload [demo-ambiguous.pdf](fixtures/documents/demo-ambiguous.pdf) if you uploaded from disk in step 1. For the sample path use the **28 Nov sample**. Leave the action unclear and confirm the transcription. **Memory** and **Ask** show the unresolved evidence. A clarification task can be drafted from Memory.
4. As **Shubham**, open **Care → New task**, choose **Rohan**, save the draft and assign it. Switch to **Rohan**, accept the responsibility and mark it complete. Reload to see the saved history.

## Prototype boundaries

Ask uses bounded, deterministic server retrieval in English, Hindi and Hinglish. Typed input remains available throughout the voice flow.
Ask supports reviewed prescriptions, source retrieval, prior records, comparisons, medication history, discrepancies, observations and care drafts. Relationships are relative to the acting demo identity. The server keeps a bounded follow-up context for each demo session and checks access again on each turn. Use **Clear follow-up context** to reset it.

Vault accepts one PDF, JPEG or PNG at a time. Limits are 8 MiB, 20 PDF pages, and 12 million image pixels. Supply only fictional documents. Native PDF text extraction recognizes a small vocabulary of labeled fields and simple explicit instructions. PDF scans, JPEGs and PNGs without extractable text open for manual review with their originals intact. Tesseract and scanned-PDF rasterization are outside this checkpoint. Each review records one medication event or observation, with manual entry for fields the extractor cannot propose. Corrections append a revision, and extracts and drafts are excluded from Memory and Ask.

The API compares dated source actions, keeps missing dates unknown, and distinguishes source transcription from clinical confirmation. A discrepancy can be linked to a separate reviewed clinician source that explicitly documents the action. The synthetic demo does not authenticate clinicians or establish current treatment.

## Verify microphone and spoken playback

1. Open [localhost:3000/ask](http://localhost:3000/ask) in a browser that exposes Web Speech Recognition. Start with current desktop Chrome. Recognition depends on the browser, OS, permissions, microphone and speech service. Use HTTPS on a remote host.
2. In Vault, review the 27 November fictional sample as **Shubham**. Switch to **Papa**, grant **Rohan** prescription access in Circle, then switch to **Rohan** and open Ask.
3. Choose **Hindi / Hinglish**, read the disclosure, click the microphone, and grant permission if prompted. Try “पापा की बीपी की नई पर्ची दिखाओ” and “Papa ki latest BP wali parchi dikhao.” Try “Show Papa’s latest prescription” using **English (India)**. Check the listening indicator and transcript. Stop or let the browser finish, edit the transcript, then click **Ask** and open the linked source.
4. Repeat with “Purani wali bhi dikhao” and “Dono mein kya change hua?” The earlier prescription and comparison should use the same context. Try **Play summary**, **Stop playback**, and **Mute spoken responses**. Playback uses an available local voice in the chosen language.
5. As **Shubham**, review the 28 November sample and leave its action unclear. Ask about Papa’s BP medicines, then say “Bhai ko Papa ki dawai par clinician se clarification ke liye bolo.” Edit and confirm the proposed draft. Assignment and acceptance remain separate steps.
6. As **Papa**, revoke **Rohan**’s prescription access. Switch to **Rohan** and ask via microphone and text. Both paths must deny access. Also test declining browser permission and using typed input afterward.

The browser may use a remote recognition service. Speak fictional details only. Parchi does not receive or store audio. Playback is explicit and uses local voices where available. Physical transcription and audible playback still require human verification. Browser support details are available in the [Web Speech API documentation](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API).

For automated browser checks on a fresh synthetic Compose volume, install the test driver into the ignored cache and run the smoke test. The default test mocks speech APIs while using the live app, actual PDF uploads and actual server authorization. The native probe starts the browser API without mocks or human speech.

```sh
npm install --prefix .npm-cache/browser --no-save --no-package-lock playwright-core@1.65.1
node tests/voice-smoke.mjs
node tests/voice-smoke.mjs --native
```

Run `node tests/release-review.mjs` to check the nine core screens and regenerate desktop and mobile captures on a fresh rehearsal workspace. To verify real service recovery on that disposable project, set `PARCHI_TEST_COMPOSE_PROJECT` to its name and run `node tests/release-review.mjs --outage`. The outage check briefly stops the rehearsal API before restoring it.

## Try a clarification handover and doctor visit summary

1. As **Shubham**, review the two fictional prescriptions in Vault, leaving the later change uncertain. From the discrepancy in Memory, draft a clarification task for **Rohan**, confirm the details and assign it.
2. As **Rohan**, accept the responsibility. Request record access in Circle if needed. As **Papa**, approve the requested prescription access. The task itself grants no medical access.
3. Upload and review the fictional [clinician clarification](fixtures/documents/demo-clarification.pdf) as an authorized reviewer. As **Rohan**, open the accepted handover and link the reviewed source. Completing the task preserves its history and leaves the discrepancy unresolved.
4. As **Shubham**, record the clinician confirmation in Memory using the separate supporting source. Ask about the documented medication change and open the cited original. Confirmation records what the source documents.
5. Open **Doctor visit summary** in Care or ask “Papa ki medical history doctor ko dikhane ke liye ready karo.” Review the coverage notice and select **Print or save PDF**. The app rechecks access before opening the browser print dialog. Printed or saved copies cannot be remotely revoked.

Run `node tests/care-smoke.mjs` on a fresh synthetic Compose volume using the same browser test driver as above. After restarting both services with the same volume, run `node tests/care-smoke.mjs --restart` to check that the linked evidence, completed handover and reviewed state persisted.

## API

Browser requests use the same-origin `/api` prefix.

| Area | Endpoints |
|---|---|
| Workspace | `GET /health`, `GET /session`, `POST /demo/session`, `GET /workspace`, `GET /family` |
| Circle | `POST /relationships/{patient}`, `POST /patients/{patient}/consents`, `POST /patients/{patient}/access-requests` |
| Vault and Memory | `GET /patients/{patient}/documents`, `POST /patients/{patient}/documents?kind=Prescription` (multipart field `file`), `POST /patients/{patient}/samples/{sample}`, `GET /documents/{id}`, `GET /documents/{id}/file`, `POST /documents/{id}/draft`, `POST /documents/{id}/review`, `POST /documents/{id}/confirmation`, `GET /patients/{patient}/timeline` |
| Ask and Care | `POST /ask`, `POST /ask/reset`, `GET /tasks`, `GET /tasks/{id}`, `POST /tasks`, `POST /tasks/{id}/transition`, `GET /tasks/{id}/handover`, `POST /tasks/{id}/evidence`, `GET /patients/{patient}/doctor-summary` |

The [implementation plan](docs/IMPLEMENTATION-PLAN.md), [status log](docs/STATUS.md), and [brand kit](brand/BRAND.md) describe the approved direction, verification, and shared tokens. See [AGENTS.md](AGENTS.md) for repository instructions.

## Release and submission

See the [release report](docs/RELEASE-REPORT.md) and [acceptance checklist](RELEASE-CHECKLIST.md) for actual verification, the Git contribution history and remaining work. This workspace uses fictional identities and records and offers neither clinical validation nor production healthcare security. Future work includes real identity and consent, support for scans and handwriting, and human validation of multilingual voice.

Submission assets pending approval and preparation: public repository link, demo video and PDF pitch deck. Optional public demo link is pending a deployment decision.
