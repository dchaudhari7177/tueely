-- catalog, migration 0001. See migrations/core/0001_init.sql for the rules.

CREATE TABLE IF NOT EXISTS catalog_categories (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT,
  position    INTEGER NOT NULL DEFAULT 0,
  is_visible  INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS catalog_items (
  id          TEXT PRIMARY KEY,
  category_id TEXT REFERENCES catalog_categories (id) ON DELETE SET NULL,
  name        TEXT NOT NULL,
  description TEXT,
  -- Money is stored in the smallest unit of the site's currency (cents).
  price_minor INTEGER NOT NULL DEFAULT 0,
  image_url   TEXT,
  position    INTEGER NOT NULL DEFAULT 0,
  is_visible  INTEGER NOT NULL DEFAULT 1,
  is_featured INTEGER NOT NULL DEFAULT 0,
  is_sold_out INTEGER NOT NULL DEFAULT 0,
  -- Used only when the site enables catalog({ stock: true }) or { barcodes: true }.
  stock_count INTEGER,
  barcode     TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS catalog_items_category ON catalog_items (category_id, position);
CREATE UNIQUE INDEX IF NOT EXISTS catalog_items_barcode ON catalog_items (barcode) WHERE barcode IS NOT NULL;
