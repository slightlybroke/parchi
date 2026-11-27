import hashlib
import secrets
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse

from . import domain, models
from .storage import configured_storage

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
            result = domain.snapshot(db, form.actor)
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
            return domain.snapshot(db, actor_for(db, request))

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

    @app.post("/patients/{patient}/samples/{sample}")
    def add_sample(patient: models.Identifier, sample: models.Identifier, request: Request):
        with storage.connection(write=True) as db:
            actor = actor_for(db, request)
            record = next((item for item in storage.catalog["samples"]
                           if item["id"] == sample and item["patientId"] == patient), None)
            if not record:
                raise domain.missing()
            if not domain.manages(db, actor, patient) or not domain.readable(db, actor, patient, record["kind"]):
                raise domain.denied()
            if not domain.documents(db, actor, doc_id=sample):
                storage.insert_document(db, record)
                domain.audit(db, actor, "document:add_sample", sample)
        return {"id": sample}

    @app.get("/documents/{doc_id}")
    def document(doc_id: models.Identifier, request: Request):
        with storage.connection() as db:
            return domain.document(db, actor_for(db, request), doc_id)

    @app.get("/documents/{doc_id}/file")
    def original(doc_id: models.Identifier, request: Request):
        with storage.connection() as db:
            record = domain.document(db, actor_for(db, request), doc_id)
            path = storage.original_path(record["id"])
            if not path.is_file():
                raise domain.missing()
        return FileResponse(path, media_type="text/plain", filename="fictional-original.txt")

    @app.post("/documents/{doc_id}/review")
    def review(doc_id: models.Identifier, form: models.Review, request: Request):
        with storage.connection(write=True) as db:
            domain.review(db, actor_for(db, request), doc_id, form)
        return {"ok": True}

    @app.get("/patients/{patient}/timeline")
    def timeline(patient: models.Identifier, request: Request):
        with storage.connection() as db:
            actor = actor_for(db, request)
            scoped = domain.records(db, actor, patient)
            return {"records": scoped, "discrepancies": domain.disagreements(db, scoped)}

    @app.post("/ask")
    def ask(form: models.Question, request: Request):
        with storage.connection() as db:
            return domain.answer(db, actor_for(db, request), form.patientId, form.question)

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
