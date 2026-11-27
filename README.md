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

1. As **Anika**, open **Vault → Add record → Use 27 Nov sample**. Compare the source and fields, check the confirmation and confirm the review. Open the new entry in **Memory**.
2. Switch to **Papa**, open **Circle**, and grant **Rohan** read access to **Prescription**. Switch to **Rohan**, open **Ask**, and submit “Papa ki BP ki dawai.” Open the source from the result. Try this before granting access or after revoking it to see the restricted state.
3. As **Anika**, add and review the **28 Nov sample** and leave its action unclear. **Memory** and the same **Ask** query now show an unresolved discrepancy with both sources.
4. As **Anika**, open **Care → New task**, choose **Rohan**, save the draft and assign it. Switch to **Rohan**, accept the responsibility and mark it complete. Reload to see the saved history.

## Prototype boundaries

Ask uses bounded, deterministic server retrieval in English, Hindi and Hinglish. The microphone shows the typed fallback. Vault uses predefined fictional sources and extraction fields. The file chooser validates basic filename and size constraints locally and discards bytes. Identity sessions, consent, record and original reads, reviewed events, discrepancies, relationship labels, and care transitions and history are API-backed. Earlier browser demo data is ignored.

## Phase 2 API

Browser requests use the same-origin `/api` prefix.

| Area | Endpoints |
|---|---|
| Workspace | `GET /health`, `GET /session`, `POST /demo/session`, `GET /workspace`, `GET /family` |
| Circle | `POST /relationships/{patient}`, `POST /patients/{patient}/consents`, `POST /patients/{patient}/access-requests` |
| Vault and Memory | `GET /patients/{patient}/documents`, `POST /patients/{patient}/samples/{sample}`, `GET /documents/{id}`, `GET /documents/{id}/file`, `POST /documents/{id}/review`, `GET /patients/{patient}/timeline` |
| Ask and Care | `POST /ask`, `GET /tasks`, `GET /tasks/{id}`, `POST /tasks`, `POST /tasks/{id}/transition` |

The [implementation plan](docs/IMPLEMENTATION-PLAN.md), [status log](docs/STATUS.md), and [brand kit](brand/BRAND.md) describe the approved direction, verification, and shared tokens. See [AGENTS.md](AGENTS.md) for repository instructions.
