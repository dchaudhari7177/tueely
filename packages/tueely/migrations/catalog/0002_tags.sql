-- catalog, migration 0002. See migrations/core/0001_init.sql for the rules.
--
-- Tags on items, such as vegetarian, vegan, spicy or gluten-free: shown on
-- the item and used to filter the page. Stored as a JSON array of lowercase
-- words joined by hyphens, '["vegetarian","spicy"]'. NULL means no tags.
-- A catalog is small enough to filter in the Worker, so there's no separate
-- table for them.

ALTER TABLE catalog_items ADD COLUMN tags TEXT;
