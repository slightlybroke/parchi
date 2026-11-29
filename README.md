<div align="center">
  <img src="public/brand/wordmark.svg" alt="Parchi" width="220" />
  <p><strong>Your family's health, on record.</strong></p>
  <p>Voice-first family health workspace connecting medical records, evidence-backed history, patient-controlled sharing, and care coordination.</p>

  <p>
    <a href="https://youtu.be/bEoya0y9wEQ"><img src="https://img.shields.io/badge/Demo-Watch_on_YouTube-B91C1C?style=for-the-badge&logo=youtube&logoColor=white" alt="Watch Demo" /></a>
    <a href="LICENSE.md"><img src="https://img.shields.io/badge/License-MIT-2F7D5B?style=for-the-badge" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker Compose" />
    <img src="https://img.shields.io/badge/Next.js-16-111827?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  </p>

  <p>
    <a href="#quick-start">Quick Start</a> ·
    <a href="#core-workflows">Core Workflows</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="docs/DEMO.md">Walkthrough</a> ·
    <a href="docs/ARCHITECTURE.md">Technical Docs</a>
  </p>
</div>

---

## Why Parchi

A family's medical history rarely lives in one place. Prescriptions are scattered across photo galleries, appointment notes get buried in chat threads, and medication changes are hard to reconstruct. When the person coordinating care is unavailable, everyone else has to piece things together from scratch.

Parchi connects original medical documents to reviewed facts, dated events, and explicit care handovers:

- **Original-first evidence**: Uploaded PDFs and images remain private and intact; extracted fields are treated as proposals until reviewed.
- **Honest chronology**: Conflicting or unclear medication changes stay visibly unresolved rather than being silently overwritten.
- **Consent-gated sharing**: Patients grant or revoke access by record category; care task assignment never implies medical-record access.
- **Voice and text retrieval**: Query authorized records in English, Hindi, or Hinglish with source citations and typed fallback.

---

## Quick Start

### Option 1: Docker Compose (Recommended)

Start both the Next.js frontend and FastAPI backend with a single command. No `.env` file, external database, or API keys are required.

```bash
docker compose up --build
```

Once healthy, open **[http://localhost:3000](http://localhost:3000)**. A persistent Docker volume (`parchi_data`) initializes automatically with synthetic family records so you can explore every workflow immediately.

### Option 2: Local Development

If you prefer running the services directly on your machine:

1. **Environment variables** (optional): Copy `.env.example` to `.env` if you need custom local overrides. The app starts without `.env` using built-in defaults.
   ```bash
   cp .env.example .env
   ```
2. **Backend (FastAPI)**:
   ```bash
   python -m venv .venv
   # Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
   pip install -r api/requirements.txt
   uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload
   ```
3. **Frontend (Next.js)**:
   ```bash
   npm install
   npm run dev
   ```
   Open **[http://localhost:3000](http://localhost:3000)**.

---

## Core Workflows

| Workspace | Purpose | Key Capability |
| :--- | :--- | :--- |
| **Vault** | Document ingestion | Upload PDFs/images, inspect proposed fields side-by-side, and confirm reviewed facts. |
| **Memory** | Temporal health history | Track dated events linked to original sources while keeping discrepancies unresolved. |
| **Ask Parchi** | Voice & text retrieval | Ask in English, Hindi, or Hinglish; inspect cited sources and follow-up context. |
| **Circle** | Patient-controlled consent | Grant, request, or revoke access per record category with server-side enforcement. |
| **Care** | Care handovers | Assign tasks, accept responsibility, link clarification evidence, and print visit summaries. |

### Evidence & Care Flow

```mermaid
flowchart LR
    A[Upload PDF / Image] --> B[Vault: Review Proposed Fields]
    B -->|Confirm| C[Memory: Dated Health Event]
    B -->|Ambiguous| D[Unresolved Discrepancy]
    C --> E[Ask Parchi: Voice / Text Query]
    D --> F[Care: Draft Clarification Task]
    F --> G[Circle: Patient Grants Scope]
    G --> H[Caregiver Accepts & Completes]
```

### Screenshots

<table>
  <tr>
    <td align="center"><strong>Home Workspace</strong></td>
    <td align="center"><strong>Document Review</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/home-desktop.png" alt="Parchi Home Workspace" width="100%" /></td>
    <td><img src="docs/screenshots/document-review-desktop.png" alt="Parchi Document Review" width="100%" /></td>
  </tr>
  <tr>
    <td align="center"><strong>Ask Parchi (Discrepancy Detection)</strong></td>
    <td align="center"><strong>Mobile Experience</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/ask-discrepancy-desktop.png" alt="Ask Parchi Discrepancy" width="100%" /></td>
    <td align="center"><img src="docs/screenshots/home-mobile.png" alt="Parchi Mobile Home" width="240" /></td>
  </tr>
</table>

---

## Architecture

```mermaid
flowchart TB
    Browser[Browser / Web Speech API] --> Next[Next.js :3000]
    Next -->|/api rewrite| API[FastAPI :8000]
    API --> SQLite[(SQLite)]
    API --> Volume[(Private Originals /data)]
```

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS. All `/api/*` requests proxy to the backend via Next.js rewrites.
- **Backend**: FastAPI, Pydantic, `pypdf`, and Pillow running on Python 3.12 with SQLite persistence.
- **Authorization**: Server-authoritative session cookies and per-category scope checks on every read, write, and print action.

For a deeper technical breakdown, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DEMO.md](docs/DEMO.md).

---

## Verification

```bash
# Frontend typecheck and lint
npm run typecheck
npm run lint

# Backend tests
python -m pytest tests/
```

---

## License

Released under the [MIT License](LICENSE.md).
