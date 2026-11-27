# Parchi

Your family's health, on record.

## Start the synthetic demo

From the repository root with a running Docker engine and Compose:

```sh
docker compose up --build -d --wait
docker compose ps
```

Open [localhost:3000](http://localhost:3000). Compose starts Next.js and a private FastAPI service and seeds a persistent SQLite volume with fictional records. Setup requires no environment file, API keys or host Python. Use **Demo identity** to switch roles. Anyone with access to this synthetic demo can switch personas. Keep real patient information out of Parchi.

On Windows, if Docker Desktop is running and its CLI is absent from PATH, invoke it with `& "$env:LOCALAPPDATA\Programs\DockerDesktop\resources\bin\docker.exe"` in regular PowerShell.

### Lifecycle and troubleshooting

```sh
docker compose logs --tail=100 web api
docker compose exec api python --version
docker compose restart
docker compose down
```

`docker compose down` keeps the database and originals. To explicitly erase this project's demo data and sessions, run `docker compose down --volumes`, then start again. That reset is destructive. For an isolated test instance, use a separate Compose project name after freeing port 3000.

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

1. As **Anika**, open **Vault → Add record**. Upload [demo-upload.pdf](fixtures/documents/demo-upload.pdf) from disk, or select **Use 27 Nov sample** for the existing demo. Compare the original and extracted fields, save a draft if needed, then confirm the review. Open the entry in **Memory**.
2. Switch to **Papa**, open **Circle**, and grant **Rohan** read access to **Prescription**. Switch to **Rohan**, open **Ask**, and submit “Papa ki BP ki dawai.” Open the source from the result. Try this before granting access or after revoking it to see the restricted state.
3. As **Anika**, upload [demo-ambiguous.pdf](fixtures/documents/demo-ambiguous.pdf) if you uploaded from disk in step 1. For the sample path use the **28 Nov sample**. Leave the action unclear and confirm the transcription. **Memory** and **Ask** show the unresolved evidence. A clarification task can be drafted from Memory.
4. As **Anika**, open **Care → New task**, choose **Rohan**, save the draft and assign it. Switch to **Rohan**, accept the responsibility and mark it complete. Reload to see the saved history.

## Prototype boundaries

Ask uses bounded, deterministic server retrieval in English, Hindi and Hinglish. The microphone shows the typed fallback.

Vault accepts one PDF, JPEG or PNG at a time. Limits are 8 MiB, 20 PDF pages, and 12 million image pixels. Supply only fictional documents. Native PDF text extraction recognizes a small vocabulary of labeled fields and simple explicit instructions. PDF scans, JPEGs and PNGs without extractable text open for manual review with their originals intact. Tesseract and scanned-PDF rasterization are outside this checkpoint. Each review records one medication event or observation, with manual entry for fields the extractor cannot propose. Corrections append a revision, and extracts and drafts are excluded from Memory and Ask.

The API compares dated source actions, keeps missing dates unknown, and distinguishes source transcription from clinical confirmation. A discrepancy can be linked to a separate reviewed clinician source that explicitly documents the action. The synthetic demo does not authenticate clinicians or establish current treatment.

## API

Browser requests use the same-origin `/api` prefix.

| Area | Endpoints |
|---|---|
| Workspace | `GET /health`, `GET /session`, `POST /demo/session`, `GET /workspace`, `GET /family` |
| Circle | `POST /relationships/{patient}`, `POST /patients/{patient}/consents`, `POST /patients/{patient}/access-requests` |
| Vault and Memory | `GET /patients/{patient}/documents`, `POST /patients/{patient}/documents?kind=Prescription` (multipart field `file`), `POST /patients/{patient}/samples/{sample}`, `GET /documents/{id}`, `GET /documents/{id}/file`, `POST /documents/{id}/draft`, `POST /documents/{id}/review`, `POST /documents/{id}/confirmation`, `GET /patients/{patient}/timeline` |
| Ask and Care | `POST /ask`, `GET /tasks`, `GET /tasks/{id}`, `POST /tasks`, `POST /tasks/{id}/transition` |

The [implementation plan](docs/IMPLEMENTATION-PLAN.md), [status log](docs/STATUS.md), and [brand kit](brand/BRAND.md) describe the approved direction, verification, and shared tokens. See [AGENTS.md](AGENTS.md) for repository instructions.
