-- core, migration 0001. Every site has these tables.
--
-- Rules for every migrations folder in this package:
--   * Every table name starts with its module's prefix (core_, catalog_, ...).
--   * Never edit a migration after it has shipped in a release. Add the next
--     numbered file instead (0002_..., 0003_...). Client sites refuse to sync
--     a migration whose content changed.
--   * A breaking change is split across releases: add the new column first,
--     drop the old one only once every client has upgraded.

-- Owner-editable settings, as JSON. A missing key means "use the default
-- from the code", so adding a setting never needs a migration.
CREATE TABLE IF NOT EXISTS core_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
