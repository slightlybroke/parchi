CREATE TABLE IF NOT EXISTS care_context (
    task TEXT PRIMARY KEY REFERENCES tasks(id),
    discrepancy TEXT NOT NULL REFERENCES documents(id)
);
CREATE INDEX IF NOT EXISTS care_context_discrepancy ON care_context(discrepancy);

CREATE TABLE IF NOT EXISTS task_evidence (
    task TEXT NOT NULL REFERENCES tasks(id),
    revision INTEGER NOT NULL REFERENCES review_revisions(id),
    actor TEXT NOT NULL REFERENCES actors(id),
    attached_at TEXT NOT NULL,
    PRIMARY KEY (task, revision)
);
PRAGMA user_version = 4;
