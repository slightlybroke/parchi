# Parchi · पर्ची

**Your family's health, on record.**

Care shouldn't depend on one person.

\!\[Hackathon\](https://img.shields.io/badge/Scaler%20%C3%97%20Wispr-India%20Runs%20on%20Voice-8B2635) \!\[MIT License\](https://img.shields.io/badge/License-MIT-2F7D5B.svg) \!\[Docker Compose\](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white) [\!\[Next.js\](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](<https://nextjs.org/>) [\!\[FastAPI\](https://img.shields.io/badge/API-FastAPI-009688?logo=fastapi&logoColor=white)](<https://fastapi.tiangolo.com/>)

[![Watch Demo](https://img.shields.io/badge/▶_Watch_Demo-YouTube-red?style=for-the-badge&logo=youtube)](https://youtu.be/bEoya0y9wEQ)
[![MIT License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

[Demo Walkthrough](docs/DEMO.md) ·
[Architecture](docs/ARCHITECTURE.md) ·
[GitHub Repository](https://github.com/slightlybroke/parchi)

---

## The problem

A family's medical history often lives in one person's phone.

Prescriptions are scattered across photo galleries. Appointment notes get lost in conversations. Medication changes become difficult to reconstruct. When the person coordinating care is unavailable, everyone else has to start piecing things together.

The problem isn't just storing medical documents. It's making sure the right family member can find the right information, understand where it came from, and take responsibility without losing the context.

## Meet Parchi

Parchi is a voice-first family health workspace that connects medical records, evidence-backed health history, patient-controlled sharing and family care coordination.

Instead of treating a prescription as just another uploaded file, Parchi connects the original document to reviewed information, dated events and subsequent clarifications.

When records disagree, the discrepancy remains visible rather than being silently resolved. When care needs to be handed over, the next person can access the relevant evidence with the patient's permission.

**One family's medical history. More than one person able to care for it.**

## What you can do with Parchi

### 1\. Vault — Keep the original. Review the facts.

<details> <summary>Explore Vault</summary>

Upload a medical PDF or image and preserve its original privately.

- Extract supported fields from documents.
- Review proposed information against the original.
- Correct or manually enter information before confirmation.
- Keep document revisions and their review history.
- Handle scanned documents through manual review.

An uploaded document does not automatically become a confirmed medical fact.

/details>

### 2\. Memory — Build a history you can trace.

<details> <summary>Explore Memory</summary>

Create a dated health history backed by reviewed source documents.

- Connect recorded events to their original evidence.
- Preserve corrections and earlier reviews.
- Compare dated prescriptions and recorded changes.
- Keep conflicting or unclear medication instructions unresolved.
- Distinguish source transcription from clinical confirmation.

The goal is not to guess what happened. It is to show what the records actually establish.

</details>

### 3\. Ask — Find family health information by asking.

<details> <summary>Explore Ask</summary>

Retrieve authorized health information through voice or text.

- Ask questions in supported Hindi, Hinglish and English.
- Find prescriptions and earlier records.
- Compare previous and current prescriptions.
- Retrieve observations and documented discrepancies.
- Open the source behind an answer.
- Prepare care-related drafts and doctor visit summaries.

Typed input remains available when browser speech recognition is unavailable.

</details>

### 4\. Circle — Sharing should belong to the patient.

<details> <summary>Explore Circle</summary>

Give family members access to relevant records without handing over everything.

- Grant or revoke access by record category.
- Request access to protected records.
- Approve or decline access requests.
- Keep patient consent separate from task assignment.
- Recheck authorization when protected information is accessed.

A care responsibility does not automatically grant medical-record access.

</details>

### 5\. Care — Hand over responsibility, not just instructions.

<details> <summary>Explore Care</summary>

Coordinate family responsibilities with an explicit history of who did what.

- Draft and assign care tasks.
- Let the receiving family member accept responsibility.
- Link reviewed clarification evidence to a handover.
- Record task completion without erasing its history.
- Prepare a doctor visit summary for printing or saving as PDF.

The next caregiver should be able to understand the responsibility and the evidence behind it.

</details>

---

## See Parchi in action

**Watch the final demo on YouTube**

The following screenshots are from the actual release UI and use fictional family profiles and medical records.

\!Parchi family workspace

_The family workspace._

\!Parchi document review

_Review extracted information against the original document._

\!Parchi Ask interface

_Ask questions and follow the evidence._

Browse all desktop and mobile screenshots.

---

## Run Parchi locally

Get the fictional demo running with Docker Compose.

**Requirements**

- Docker Engine or Docker Desktop
- Docker Compose v2
- Internet access for the initial image build and dependency installation

**Start the application**

bash

```bash
git clone https://github.com/slightlybroke/parchi.git
cd parchi

docker compose up --build -d --wait
```

Open:

**http://localhost:3000**

That's it. No `.env` file, API keys, external AI provider account or host Python installation is required for the core demo.

The Compose setup starts:

- **Next.js frontend** — the application interface.
- **FastAPI backend** — sessions, authorization, document processing, retrieval and care workflows.
- **SQLite storage** — persistent application records.
- **Private document storage** — original uploaded files.

The database and document originals persist in a named Docker volume. Stopping the application with `docker compose down` does not delete them.

### Try the demo

Use the built-in fictional demo identities to explore different family roles.

A good starting journey:

1. Open Vault and review a fictional prescription as Anika.
2. Switch to Papa and grant Rohan prescription access through Circle.
3. Switch to Rohan and ask Parchi about Papa's medication.
4. Open the original source behind the answer.
5. Explore an ambiguous prescription and see how Memory preserves the unresolved discrepancy.
6. Create a care task, assign it to Rohan and complete the handover.
7. Prepare a doctor visit summary.

For the complete guided experience, including sample documents and clarification workflows, see **docs/DEMO.md**.

**Important:** Demo identity switching is intentionally unrestricted. Anyone using the synthetic demo can switch between fictional personas. Never upload real patient information.

---

## How it works

Parchi uses a Next.js frontend with a same-origin API proxy and a private FastAPI backend.

mermaid

```mermaid
flowchart TD
    U[Family members] --> W[Next.js frontend]
    W --> P[Same-origin API proxy]
    P --> A[FastAPI backend]

    A --> S[Session and authorization]
    A --> V[Vault and document review]
    A --> M[Memory and evidence]
    A --> Q[Deterministic Ask retrieval]
    A --> C[Circle and consent]
    A --> T[Care and handovers]

    V --> D[(SQLite)]
    M --> D
    Q --> D
    C --> D
    T --> D

    V --> F[(Private original documents)]
    M --> F
    Q --> F
</details>
```

### Architectural decisions

- **Same-origin API:** The frontend proxies browser requests through `/api`, avoiding direct browser access to the backend service.
- **Server-side authorization:** The backend resolves demo sessions and checks permissions on protected reads and writes.
- **Evidence-first records:** Reviewed events retain their source documents and revision history.
- **Deterministic retrieval:** Ask uses bounded server-side retrieval rather than an external generative AI provider.
- **Persistent local storage:** SQLite and private document originals share a persistent Docker volume.
- **Voice with a fallback:** Browser speech recognition is optional. Typed questions and manual review keep the core experience usable without speech services.

For a deeper explanation, see docs/ARCHITECTURE.md.

---

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| Database | SQLite |
| Document processing | Native PDF text extraction, image handling and manual review |
| Voice | Web Speech API |
| Infrastructure | Docker, Docker Compose |
| Testing | Backend tests, TypeScript checks, linting and Playwright-based browser smoke tests |

Dependency versions are pinned in the manifests and lockfiles.

---

## Verification

The public release was verified on **29 November 2026**.

| Check | Result |
| --- | --- |
| Backend Docker test suite | 24 tests passed |
| ESLint | Passed |
| TypeScript typecheck | Passed |
| Production frontend build | Passed |
| Git whitespace validation | Passed |
| Release browser review | 9 live screens passed |
| Responsive checks | 320, 390, 768 and 1440 px |
| Care workflow smoke test | Passed |
| Restart and persistence smoke test | Passed |

The live care checks covered uploads, document review, consent, handovers, linked evidence, printing, revocation and persistence.

Mocked speech integration checks were previously recorded as passing. Native browser listening was probed, but physical multilingual transcription and audible playback have not been independently validated.

### Run the checks

bash

```bash
# Backend tests
docker build -f api/Dockerfile --target test -t parchi-api-test .
docker run --rm parchi-api-test

# Frontend checks
npm ci
npm run lint
npm run typecheck
npm run build

# Repository checks
git diff --check
```

### Optional browser verification

Install the browser test driver into the ignored cache:

bash

```bash
npm install --prefix .npm-cache/browser --no-save --no-package-lock playwright-core@1.65.1
```

Run the browser suites against a fresh synthetic Compose workspace:

bash

```bash
node tests/release-review.mjs
node tests/care-smoke.mjs
```

Additional speech and persistence checks are documented in the testing instructions and docs/DEMO.md.

See docs/RELEASE-REPORT.md and RELEASE-CHECKLIST.md for detailed release verification.

---

## Current limitations

Parchi is a working prototype, not a production healthcare platform.

- **Identity:** Demo identity switching is unrestricted and is not production authentication.
- **Synthetic data:** Family profiles, medical records and clinician-attributed documents are fictional. The application does not authenticate clinicians.
- **Document extraction:** Native PDF extraction recognizes a limited vocabulary of labeled fields. Scanned PDFs, images and handwriting require manual review.
- **Upload limits:** One file at a time, up to 8 MiB, 20 PDF pages and 12 million image pixels.
- **Medication events:** Each review records one medication event or observation.
- **Ask:** Retrieval is deterministic and bounded. Unsupported or ambiguous questions may require clarification or return no answer.
- **Voice:** Speech recognition depends on browser support, operating-system configuration, microphone permissions and potentially a remote browser-managed speech service.
- **Consent:** Revoking access blocks subsequent unauthorized reads, but previously delivered, saved or printed copies cannot be recalled.
- **Clinical scope:** Parchi does not diagnose conditions, recommend treatments, substitute medications or provide emergency monitoring.

Unresolved medical questions must be taken to a qualified clinician or pharmacist.

---

## Project documentation

| Document | Description |
| --- | --- |
| Demo walkthrough | Guided fictional family journey |
| Architecture | System design, data flow and authorization |
| Implementation plan | Product and engineering direction |
| Status log | Development progress |
| Release report | Release verification |
| Acceptance checklist | Release acceptance criteria |
| Brand kit | Brand identity and design tokens |
| Agent instructions | Repository development instructions |

---

## Contributing

Contributions, bug reports and thoughtful suggestions are welcome.

If you are exploring the codebase, start with the architecture documentation and the demo walkthrough. Please use synthetic data when testing document ingestion, permissions and care workflows.

Before submitting changes, run the relevant backend and frontend checks described above.

---

## License

Parchi is licensed under the **MIT License**.

See the LICENSE file for the full license text.

Third-party dependencies and interface assets remain subject to their respective licenses. Lucide and Feather attribution notices are retained in docs/LUCIDE-LICENSE.txt.

---

**Parchi · पर्ची**

_Because caring for a family shouldn't depend on one person's memory._