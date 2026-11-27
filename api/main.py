import hashlib
import json
import secrets
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from python_multipart.exceptions import MultipartParseError
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile
from starlette.formparsers import MultiPartException, MultiPartParser

from . import ask as intelligence, care, domain, ingestion, models, temporal
from .storage import configured_storage, encode

COOKIE = "parchi_demo"
MAX_AGE = 8 * 60 * 60


def token_key(token):
    return hashlib.sha256(token.encode()).hexdigest()


def actor_for(db, request):
    token = request.cookies.get(COOKIE, "")
    row = db.execute("SELECT actor FROM sessions WHERE token=? AND expires>?",
                     (token_key(token), int(time.time()))).fetchone()
    if not row:
        raise domain.Problem(401, "demo_session_required", "Open a demo session to continue.")
    return row["actor"]


def with_care_links(db, actor, disputes):
    links = care.discrepancy_tasks(db, actor, disputes)
    return [{**item, "careTasks": links.get(item["unclear"]["doc"]["id"], [])} for item in disputes]


def workspace_view(db, actor):
    result = domain.snapshot(db, actor)
    result["discrepancies"] = with_care_links(db, actor, result["discrepancies"])
    return result


def create_app(storage=None):
    storage = storage if storage is not None else configured_storage()

    @asynccontextmanager
    async def lifespan(_app):
        storage.initialize()
        yield

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def protect_response(request: Request, call_next):
        if request.method not in {"GET", "HEAD", "OPTIONS"} and request.headers.get("x-parchi-demo") != "workspace":
            response = JSONResponse(status_code=403, content={"error": {
                "code": "mutation_header_required", "message": "Open the Parchi workspace before making changes."
            }})
        else:
            response = await call_next(request)
        response.headers["Cache-Control"] = "private, no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.exception_handler(domain.Problem)
    async def handle_problem(_request, error):
        return JSONResponse(status_code=error.status, content={"error": {"code": error.code, "message": error.message}})

    @app.exception_handler(RequestValidationError)
    async def handle_validation(_request, _error):
        return JSONResponse(status_code=422, content={"error": {
            "code": "invalid_request", "message": "Check the submitted fields and try again."
        }})

    @app.get("/health")
    def health():
        with storage.connection() as db:
            db.execute("SELECT version FROM applied_seeds LIMIT 1").fetchone()
        return {"status": "ok", "mode": "synthetic-demo"}

    @app.post("/demo/session")
    def new_session(form: models.Identity, request: Request, response: Response):
        now = int(time.time())
        token = secrets.token_urlsafe(32)
        with storage.connection(write=True) as db:
            db.execute("DELETE FROM sessions WHERE expires <= ? OR token = ?",
                       (now, token_key(request.cookies.get(COOKIE, ""))))
            db.execute("INSERT INTO sessions VALUES (?,?,?)", (token_key(token), form.actor, now + MAX_AGE))
            result = workspace_view(db, form.actor)
        response.set_cookie(COOKIE, token, max_age=MAX_AGE, httponly=True, samesite="strict", path="/",
                            secure=request.url.scheme == "https")
        return result

    @app.get("/session")
    def session(request: Request):
        with storage.connection() as db:
            return {"actor": actor_for(db, request), "mode": "synthetic-demo"}

    @app.get("/workspace")
    def workspace(request: Request):
        with storage.connection() as db:
            return workspace_view(db, actor_for(db, request))

    @app.get("/family")
    def family(request: Request):
        with storage.connection() as db:
            actor_for(db, request)
            return storage.catalog["family"]

    @app.post("/relationships/{patient}")
    def relationship(patient: models.Identifier, form: models.Relationship, request: Request):
        with storage.connection(write=True) as db:
            actor = actor_for(db, request)
            if actor == patient or not db.execute("SELECT 1 FROM people WHERE id=?", (patient,)).fetchone():
                raise domain.denied()
            db.execute("""INSERT INTO relationships(actor,patient,label) VALUES (?,?,?)
                          ON CONFLICT(actor,patient) DO UPDATE SET label=excluded.label""",
                       (actor, patient, form.label))
            domain.audit(db, actor, "relationship:label", patient)
        return {"ok": True}

    @app.post("/patients/{patient}/consents")
    def consent(patient: models.Identifier, form: models.Consent, request: Request):
        with storage.connection(write=True) as db:
            actor = actor_for(db, request)
            if patient != actor or actor == form.recipient:
                raise domain.denied()
            if not db.execute("SELECT 1 FROM actors WHERE id=?", (form.recipient,)).fetchone():
                raise domain.missing()
            db.execute("""INSERT INTO consents VALUES (?,?,?,?)
                          ON CONFLICT(patient,recipient,kind) DO UPDATE SET revoked=excluded.revoked""",
                       (patient, form.recipient, form.kind, form.revoke))
            domain.audit(db, actor, "consent:revoke" if form.revoke else "consent:grant", form.recipient)
            if form.revoke:
                db.execute("""DELETE FROM ask_context WHERE patient=? AND kind=?
                           AND session IN (SELECT token FROM sessions WHERE actor=?)""",
                           (patient, form.kind, form.recipient))
        return {"ok": True}

    @app.post("/patients/{patient}/access-requests")
    def access_request(patient: models.Identifier, form: models.AccessRequest, request: Request):
        with storage.connection(write=True) as db:
            actor = actor_for(db, request)
            if not db.execute("SELECT 1 FROM people WHERE id=?", (patient,)).fetchone():
                raise domain.missing()
            if domain.readable(db, actor, patient, form.kind):
                raise domain.conflict()
            if db.execute("INSERT OR IGNORE INTO requests VALUES (?,?,?)",
                          (patient, actor, form.kind)).rowcount:
                domain.audit(db, actor, "consent:request", patient)
        return {"ok": True}

    @app.get("/patients/{patient}/documents")
    def list_documents(patient: models.Identifier, request: Request):
        with storage.connection() as db:
            return domain.documents(db, actor_for(db, request), patient)

    @app.post("/patients/{patient}/documents")
    async def upload(patient: models.Identifier, kind: models.Kind, request: Request):
        with storage.connection() as db:
            ingestion.allowed(db, actor_for(db, request), patient, kind)
        if not request.headers.get("content-type", "").lower().startswith("multipart/form-data"):
            raise domain.Problem(415, "multipart_required", "Choose a file to upload.")
        length = request.headers.get("content-length")
        if length and length.isascii() and length.isdecimal() and int(length) > ingestion.MAX_REQUEST:
            raise domain.Problem(413, "upload_too_large", "The file limit is 8 MiB.")
        exceeded = False

        async def bounded_body():
            nonlocal exceeded
            total = 0
            async for chunk in request.stream():
                total += len(chunk)
                if total > ingestion.MAX_REQUEST:
                    exceeded = True
                    raise MultiPartException("Upload too large")
                yield chunk

        try:
            form = await MultiPartParser(request.headers, bounded_body(), max_files=1, max_fields=0).parse()
        except (MultiPartException, MultipartParseError):
            if exceeded:
                raise domain.Problem(413, "upload_too_large", "The file limit is 8 MiB.") from None
            raise domain.Problem(422, "invalid_upload", "Send one PDF, JPEG or PNG file.") from None
        try:
            file = form.get("file")
            if not isinstance(file, UploadFile):
                raise domain.Problem(422, "file_required", "Choose a file to upload.")
            data = await file.read(ingestion.MAX_BYTES + 1)
        finally:
            await form.close()
        parsed = await run_in_threadpool(ingestion.analyze, data)
        with storage.connection(write=True) as db:
            return ingestion.store(db, storage, actor_for(db, request), patient, kind, data, parsed)

    @app.post("/patients/{patient}/samples/{sample}")
    def add_sample(patient: models.Identifier, sample: models.Identifier, request: Request):
        with storage.connection() as db:
            actor = actor_for(db, request)
            record = next((item for item in storage.catalog["samples"]
                           if item["id"] == sample and item["patientId"] == patient), None)
            if not record:
                raise domain.missing()
            ingestion.allowed(db, actor, patient, record["kind"])
            if domain.documents(db, actor, doc_id=sample):
                return {"id": sample, "duplicate": True}
        data = (storage.catalog_dir / "documents" / f"{sample}.pdf").read_bytes()
        parsed = ingestion.analyze(data)
        with storage.connection(write=True) as db:
            return ingestion.store(db, storage, actor_for(db, request), patient, record["kind"], data, parsed,
                                   key=sample, title=record["title"])

    @app.get("/documents/{doc_id}")
    def document(doc_id: models.Identifier, request: Request):
        with storage.connection() as db:
            actor = actor_for(db, request)
            doc = ingestion.present(db, actor, domain.document(db, actor, doc_id))
            doc["reviewHistory"] = [
                {"revision": row["id"], "supersedes": row["supersedes"], "reviewedAt": row["reviewed_at"],
                 **json.loads(row["detail"])} for row in db.execute(
                    "SELECT * FROM review_revisions WHERE document=? ORDER BY id DESC", (doc_id,)
                )
            ]
            return doc

    @app.get("/documents/{doc_id}/file")
    def original(doc_id: models.Identifier, request: Request):
        with storage.connection() as db:
            record = domain.document(db, actor_for(db, request), doc_id)
            media_type = record.get("mediaType", "text/plain")
            path = storage.uploaded_path(record["id"]) if record.get("mediaType") else storage.original_path(record["id"])
            if not path.is_file():
                raise domain.missing()
        extension = {"application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "text/plain": "txt"}[media_type]
        return FileResponse(path, media_type=media_type, filename=f"fictional-original.{extension}")

    @app.post("/documents/{doc_id}/draft")
    def draft_review(doc_id: models.Identifier, form: models.ReviewFields, request: Request):
        with storage.connection(write=True) as db:
            actor = actor_for(db, request)
            domain.reviewable(db, actor, doc_id)
            db.execute("""INSERT INTO review_drafts VALUES (?,?,?) ON CONFLICT(document) DO UPDATE
                          SET editor=excluded.editor,detail=excluded.detail""",
                       (doc_id, actor, encode(form.model_dump(mode="json"))))
        return {"ok": True}

    @app.post("/documents/{doc_id}/review")
    def review(doc_id: models.Identifier, form: models.Review, request: Request):
        with storage.connection(write=True) as db:
            actor = actor_for(db, request)
            doc = domain.reviewable(db, actor, doc_id)
            revision = domain.review(db, actor, doc, form, ingestion.present(db, actor, doc))
        return {"ok": True, "revision": revision}

    @app.post("/documents/{doc_id}/confirmation")
    def confirmation(doc_id: models.Identifier, form: models.Confirmation, request: Request):
        with storage.connection(write=True) as db:
            actor = actor_for(db, request)
            doc = domain.reviewable(db, actor, doc_id)
            source = domain.document(db, actor, form.sourceId)
            if source["patientId"] != doc["patientId"]:
                raise domain.missing()
            records = domain.records(db, actor, doc["patientId"])
            dispute = next((item for item in domain.disagreements(db, records)
                            if item["unclear"]["doc"]["id"] == doc_id), None)
            evidence = next((item["event"] for item in records if item["doc"]["id"] == form.sourceId), None)
            disputed = dispute["unclear"]["event"] if dispute else None
            if (not disputed or not evidence or doc_id == form.sourceId or not disputed["revision"]
                or not evidence["revision"] or evidence.get("uncertain") or not temporal.chronology(evidence)
                or not evidence.get("sourceText") or not evidence.get("clinician")
                or not temporal.supports_confirmation(disputed, dispute["earlier"]["event"], evidence)
                or temporal.chronology(evidence) < temporal.chronology(disputed)
                or temporal.name(form.attribution) not in {
                    temporal.name(evidence["clinician"]), temporal.name(evidence.get("issuer", ""))
                }):
                raise domain.Problem(422, "confirmation_evidence_required",
                                     "Choose a separate reviewed clinician source with an explicit, relevant action.")
            if db.execute("""INSERT OR IGNORE INTO source_confirmations
                             (disputed_revision,source_revision,actor,attribution,recorded_at) VALUES (?,?,?,?,?)""",
                          (disputed["revision"], evidence["revision"], actor, form.attribution,
                           datetime.now(timezone.utc).isoformat())).rowcount:
                domain.audit(db, actor, "document:source_confirmation", doc_id)
        return {"ok": True}

    @app.get("/patients/{patient}/timeline")
    def timeline(patient: models.Identifier, request: Request):
        with storage.connection() as db:
            actor = actor_for(db, request)
            scoped = domain.records(db, actor, patient)
            return {"records": scoped, "discrepancies": with_care_links(db, actor, domain.disagreements(db, scoped))}

    @app.get("/patients/{patient}/doctor-summary")
    def doctor_summary(patient: models.Identifier, request: Request):
        with storage.connection() as db:
            return care.summary(db, actor_for(db, request), patient)

    @app.post("/ask")
    def ask(form: models.Question, request: Request):
        with storage.connection(write=True) as db:
            return intelligence.ask(db, actor_for(db, request), token_key(request.cookies.get(COOKIE, "")),
                                    form.patientId, form.question, storage.catalog["kinship"])

    @app.post("/ask/reset")
    def reset_ask(request: Request):
        with storage.connection(write=True) as db:
            actor_for(db, request)
            db.execute("DELETE FROM ask_context WHERE session=?", (token_key(request.cookies.get(COOKIE, "")),))
        return {"ok": True}

    @app.get("/tasks")
    def tasks(request: Request):
        with storage.connection() as db:
            return domain.task_views(db, actor_for(db, request))

    @app.get("/tasks/{task_id}")
    def task(task_id: models.Identifier, request: Request):
        with storage.connection() as db:
            found = domain.task_views(db, actor_for(db, request), task_id)
            if not found:
                raise domain.missing()
            return found[0]

    @app.get("/tasks/{task_id}/handover")
    def handover(task_id: models.Identifier, request: Request):
        with storage.connection() as db:
            return care.handover(db, actor_for(db, request), task_id)

    @app.post("/tasks/{task_id}/evidence")
    def task_evidence(task_id: models.Identifier, form: models.EvidenceAttachment, request: Request):
        with storage.connection(write=True) as db:
            care.attach(db, actor_for(db, request), task_id, form.sourceId)
        return {"ok": True}

    @app.post("/tasks")
    def add_task(form: models.Draft, request: Request):
        with storage.connection(write=True) as db:
            return {"id": domain.create_task(db, actor_for(db, request), form)}

    @app.post("/tasks/{task_id}/transition")
    def transition(task_id: models.Identifier, form: models.Transition, request: Request):
        with storage.connection(write=True) as db:
            domain.transition(db, actor_for(db, request), task_id, form.status)
        return {"ok": True}

    return app


app = create_app()
