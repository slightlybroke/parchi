CREATE TABLE IF NOT EXISTS ingestion (
  document TEXT PRIMARY KEY REFERENCES documents(id),
  patient TEXT NOT NULL REFERENCES people(id),
  digest TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('application/pdf','image/jpeg','image/png')),
  size INTEGER NOT NULL CHECK (size > 0),
  uploaded_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('extracted','manual')),
  pages INTEGER NOT NULL CHECK (pages BETWEEN 1 AND 20),
  raw_pages TEXT NOT NULL,
  proposal TEXT NOT NULL,
  UNIQUE(patient, digest)
);
CREATE TABLE IF NOT EXISTS review_drafts (
  document TEXT PRIMARY KEY REFERENCES documents(id),
  editor TEXT NOT NULL REFERENCES actors(id),
  detail TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS review_revisions (
  id INTEGER PRIMARY KEY,
  document TEXT NOT NULL REFERENCES documents(id),
  reviewer TEXT NOT NULL REFERENCES actors(id),
  supersedes INTEGER REFERENCES review_revisions(id),
  effective_date TEXT NOT NULL,
  reviewed_at TEXT NOT NULL,
  detail TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS review_revisions_document ON review_revisions(document, id DESC);
CREATE TABLE IF NOT EXISTS source_confirmations (
  id INTEGER PRIMARY KEY,
  disputed_revision INTEGER NOT NULL REFERENCES review_revisions(id),
  source_revision INTEGER NOT NULL REFERENCES review_revisions(id),
  actor TEXT NOT NULL REFERENCES actors(id),
  attribution TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  UNIQUE(disputed_revision, source_revision),
  CHECK(disputed_revision <> source_revision)
);
PRAGMA user_version = 2;
