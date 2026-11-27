import json
import os
import sqlite3
from tempfile import NamedTemporaryFile
from contextlib import contextmanager
from pathlib import Path


def encode(value):
    return json.dumps(value, ensure_ascii=False)


class Storage:
    def __init__(self, directory):
        self.root = Path(directory)
        self.originals = self.root / "originals"
        self.catalog_dir = Path(__file__).resolve().parents[1] / "fixtures"
        self.catalog = json.loads((self.catalog_dir / "demo.json").read_text(encoding="utf-8"))

    @contextmanager
    def connection(self, write=False):
        db = sqlite3.connect(self.root / "parchi.sqlite3", timeout=10)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        try:
            with db:
                db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
                yield db
        finally:
            db.close()

    def original_path(self, key):
        # Only canonical IDs already resolved by the database reach this method.
        return self.originals / f"{key}.txt"

    def uploaded_path(self, key):
        return self.originals / f"{key}.original"

    def write_upload(self, key, data):
        target = self.uploaded_path(key)
        with NamedTemporaryFile(dir=self.originals, delete=False) as stage:
            staged = Path(stage.name)
            try:
                stage.write(data)
                stage.flush()
                os.fsync(stage.fileno())
            except BaseException:
                stage.close()
                staged.unlink(missing_ok=True)
                raise
        try:
            os.replace(staged, target)
        finally:
            staged.unlink(missing_ok=True)
        return target

    def insert_document(self, db, record):
        metadata = {key: value for key, value in record.items() if key != "original"}
        db.execute("INSERT INTO documents VALUES (?, ?, ?, ?)",
                   (record["id"], record["patientId"], record["kind"], encode(metadata)))
        path = self.original_path(record["id"])
        try:
            with path.open("x", encoding="utf-8") as original:
                original.write(record["original"])
        except FileExistsError:
            # A retry after a database rollback may reuse the same immutable bytes.
            if path.read_text(encoding="utf-8") != record["original"]:
                raise

    def initialize(self):
        self.originals.mkdir(parents=True, exist_ok=True)
        with self.connection() as db:
            version = db.execute("PRAGMA user_version").fetchone()[0]
            if version > 4:
                raise RuntimeError("Database schema is newer than this application")
            if version == 0:
                schema = Path(__file__).with_name("schema.sql").read_text(encoding="utf-8")
                db.executescript("BEGIN IMMEDIATE;\n" + schema + "\nCOMMIT;")
            if version < 2:
                migration = Path(__file__).with_name("migration_2.sql").read_text(encoding="utf-8")
                db.executescript("BEGIN IMMEDIATE;\n" + migration + "\nCOMMIT;")
            if version < 3:
                migration = Path(__file__).with_name("migration_3.sql").read_text(encoding="utf-8")
                db.executescript("BEGIN IMMEDIATE;\n" + migration + "\nCOMMIT;")
            if version < 4:
                migration = Path(__file__).with_name("migration_4.sql").read_text(encoding="utf-8")
                db.executescript("BEGIN IMMEDIATE;\n" + migration + "\nCOMMIT;")
        with self.connection(write=True) as db:
            if db.execute("SELECT 1 FROM applied_seeds WHERE version = 1").fetchone():
                return
            for identity, profile in self.catalog["family"].items():
                db.execute("INSERT INTO people VALUES (?, ?)", (identity, encode(profile)))
            db.executemany("INSERT INTO actors VALUES (?)", [("anika",), ("papa",), ("rohan",)])
            db.executemany("INSERT INTO relationships VALUES ('anika', ?, '', 1)", [("papa",), ("mummy",)])
            db.executemany("INSERT INTO consents(patient, recipient, kind) VALUES (?, 'anika', ?)",
                           [(patient, kind) for patient in ("papa", "mummy")
                            for kind in ("Prescription", "Lab report", "Visit note")])
            for record in self.catalog["documents"]:
                self.insert_document(db, record)
            for event in self.catalog["events"]:
                db.execute("INSERT INTO events VALUES (?, ?, ?, ?)",
                           (event["documentId"], event["reviewer"], event["date"], encode(event)))
            for task in self.catalog["tasks"]:
                db.execute("INSERT INTO tasks VALUES (?, ?, ?, ?, ?, ?, ?, ?)", (
                    task["id"], task["patientId"], task["creator"], task["assignee"],
                    task.get("sourceId"), task["title"], task["due"], task["status"],
                ))
                for entry in task["history"]:
                    db.execute("INSERT INTO audit(actor, action, object_id, at) VALUES (?, ?, ?, ?)",
                               (entry["actor"], "task:" + entry["action"], task["id"], entry["at"]))
            db.execute("INSERT INTO applied_seeds VALUES (1)")


def configured_storage():
    return Storage(os.getenv("PARCHI_DATA_DIR", ".parchi-data"))
