-- __NAME__, migration 0001. See migrations/core/0001_init.sql for the rules.
-- Every table starts with "__TABLE__", and only this module writes to its tables:
-- other modules and client pages use its server functions instead.
-- Replace this example with the real tables.

CREATE TABLE IF NOT EXISTS __TABLE__examples (
  id         TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
