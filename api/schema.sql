CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, profile TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS actors (id TEXT PRIMARY KEY REFERENCES people(id));
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, actor TEXT NOT NULL REFERENCES actors(id), expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS relationships (
  actor TEXT REFERENCES actors(id), patient TEXT REFERENCES people(id), label TEXT NOT NULL,
  can_review INTEGER NOT NULL DEFAULT 0 CHECK (can_review IN (0,1)),
  PRIMARY KEY (actor, patient)
);
CREATE TABLE IF NOT EXISTS consents (
  patient TEXT REFERENCES people(id), recipient TEXT REFERENCES actors(id), kind TEXT NOT NULL
    CHECK (kind IN ('Prescription','Lab report','Visit note')),
  revoked INTEGER NOT NULL DEFAULT 0 CHECK (revoked IN (0,1)),
  PRIMARY KEY (patient, recipient, kind), CHECK (patient <> recipient)
);
CREATE TABLE IF NOT EXISTS requests (
  patient TEXT REFERENCES people(id), actor TEXT REFERENCES actors(id), kind TEXT NOT NULL,
  PRIMARY KEY (patient, actor, kind)
);
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY, patient TEXT NOT NULL REFERENCES people(id), kind TEXT NOT NULL,
  metadata TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS documents_scope ON documents(patient, kind);
CREATE TABLE IF NOT EXISTS events (
  document TEXT PRIMARY KEY REFERENCES documents(id), reviewer TEXT NOT NULL REFERENCES actors(id),
  effective_date TEXT NOT NULL, detail TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS discrepancies (
  unclear TEXT PRIMARY KEY REFERENCES events(document), earlier TEXT NOT NULL REFERENCES events(document),
  CHECK (unclear <> earlier)
);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, patient TEXT NOT NULL REFERENCES people(id),
  creator TEXT NOT NULL REFERENCES actors(id), assignee TEXT NOT NULL REFERENCES actors(id),
  source TEXT REFERENCES documents(id), title TEXT NOT NULL, due TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Draft','Assigned','Accepted','Completed','Cancelled'))
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY, actor TEXT NOT NULL REFERENCES actors(id), action TEXT NOT NULL,
  object_id TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS applied_seeds (version INTEGER PRIMARY KEY);
PRAGMA user_version = 1;
