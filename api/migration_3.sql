CREATE TABLE IF NOT EXISTS ask_context (
  session TEXT PRIMARY KEY REFERENCES sessions(token) ON DELETE CASCADE,
  selection TEXT NOT NULL REFERENCES people(id),
  patient TEXT NOT NULL REFERENCES people(id),
  kind TEXT NOT NULL,
  condition TEXT NOT NULL,
  source TEXT REFERENCES documents(id),
  focus TEXT REFERENCES documents(id)
);
PRAGMA user_version = 3;
