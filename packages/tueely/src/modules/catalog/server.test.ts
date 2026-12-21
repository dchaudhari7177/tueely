import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { PACKAGE_ROOT } from "../../node/package-root.js";
import type { Database, Statement } from "../../server/index.js";
import { listCatalog, listFeaturedItems } from "./server.js";

// A real SQLite database (D1 is SQLite) with the module's own migration,
// behind the same Database interface the package uses for D1.
function sqliteDb(): { db: Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  sqlite.exec(readFileSync(join(PACKAGE_ROOT, "migrations/catalog/0001_init.sql"), "utf8"));
  const statement = (sql: string, values: unknown[] = []): Statement => ({
    bind: (...next) => statement(sql, next),
    all: async <T,>() => ({ results: sqlite.prepare(sql).all(...(values as SQLInputValue[])) as T[] }),
    first: async <T,>() => (sqlite.prepare(sql).get(...(values as SQLInputValue[])) as T | undefined) ?? null,
    run: async () => sqlite.prepare(sql).run(...(values as SQLInputValue[])),
  });
  return { db: { prepare: (sql) => statement(sql), batch: async () => [] }, sqlite };
}

let db: Database;
let sqlite: DatabaseSync;

beforeEach(() => {
  ({ db, sqlite } = sqliteDb());
  sqlite.exec(`
    INSERT INTO catalog_categories (id, name, position, is_visible) VALUES
      ('mains', 'Mains', 1, 1),
      ('empty', 'Empty', 2, 1),
      ('winter', 'Winter specials', 3, 0);
    INSERT INTO catalog_items (id, category_id, name, position, is_featured, is_sold_out, is_visible) VALUES
      ('curry', 'mains', 'Curry', 1, 1, 0, 1),
      ('stew', 'mains', 'Stew', 2, 0, 1, 1),
      ('secret', 'mains', 'Secret', 3, 0, 0, 0),
      ('soup', 'winter', 'Soup', 1, 1, 0, 1),
      ('tea', NULL, 'Tea', 1, 1, 0, 1);
  `);
});

describe("listCatalog", () => {
  it("groups items by category, drops empty categories and puts loose items last", async () => {
    const categories = await listCatalog(db);
    expect(categories.map((c) => c.name)).toEqual(["Mains", null]);
    expect(categories[0]?.items.map((i) => i.id)).toEqual(["curry", "stew"]);
    expect(categories[1]?.items.map((i) => i.id)).toEqual(["tea"]);
  });

  it("hides the items of a hidden category instead of moving them to the loose group", async () => {
    const ids = (await listCatalog(db)).flatMap((c) => c.items.map((i) => i.id));
    expect(ids).not.toContain("soup");
  });

  it("leaves out sold-out items when asked", async () => {
    const ids = (await listCatalog(db, { includeSoldOut: false })).flatMap((c) => c.items.map((i) => i.id));
    expect(ids).toEqual(["curry", "tea"]);
  });

  it("maps columns to camelCase and flags to booleans", async () => {
    const stew = (await listCatalog(db))[0]?.items[1];
    expect(stew).toMatchObject({ id: "stew", categoryId: "mains", priceMinor: 0, isSoldOut: true, isFeatured: false });
  });
});

describe("listFeaturedItems", () => {
  it("lists visible featured items, not ones in a hidden category", async () => {
    expect((await listFeaturedItems(db)).map((i) => i.id)).toEqual(["curry", "tea"]);
    expect((await listFeaturedItems(db, { limit: 1 })).map((i) => i.id)).toEqual(["curry"]);
  });
});
