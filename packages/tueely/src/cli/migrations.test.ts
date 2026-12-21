import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { tablePrefix } from "../core/index.js";
import { PACKAGE_ROOT } from "../node/package-root.js";
import { planMigrations, writeMigrations, type MigrationSource } from "./migrations.js";

let root: string;
let target: string;
let sources: MigrationSource[];

function module(name: string, files: Record<string, string>): MigrationSource {
  const dir = join(root, "modules", name);
  mkdirSync(dir, { recursive: true });
  for (const [file, sql] of Object.entries(files)) writeFileSync(join(dir, file), sql);
  return { module: name, dir };
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "tueely-migrations-"));
  target = join(root, "client", "migrations");
  sources = [module("core", { "0001_init.sql": "CREATE TABLE core_settings (k);" }), module("catalog", { "0001_init.sql": "CREATE TABLE catalog_items (id);" })];
});

describe("planMigrations", () => {
  it("numbers new migrations in module order", () => {
    const plan = planMigrations(sources, target);
    expect(plan.add.map((m) => m.file)).toEqual(["0001_core__0001_init.sql", "0002_catalog__0001_init.sql"]);
    expect(plan.add[1]?.content).toMatch(/^-- tueely: from catalog\/0001_init.sql/);
  });

  it("only adds what's new, after what's there", () => {
    writeMigrations(planMigrations(sources, target), target);
    sources.push(module("ordering", { "0001_init.sql": "CREATE TABLE ordering_orders (id);" }));
    module("catalog", { "0002_stock.sql": "ALTER TABLE catalog_items ADD stock INTEGER;" });
    const plan = planMigrations(sources, target);
    expect(plan.add.map((m) => m.file)).toEqual(["0003_catalog__0002_stock.sql", "0004_ordering__0001_init.sql"]);
    expect(plan.upToDate).toBe(2);
  });

  it("refuses a shipped migration whose content changed", () => {
    writeMigrations(planMigrations(sources, target), target);
    module("catalog", { "0001_init.sql": "CREATE TABLE catalog_items (id, sneaky);" });
    const plan = planMigrations(sources, target);
    expect(plan.changed).toEqual(["0002_catalog__0001_init.sql (from catalog/0001_init.sql)"]);
    expect(plan.add).toEqual([]);
  });

  it("refuses a shipped migration that was renamed, so it can't run twice", () => {
    writeMigrations(planMigrations(sources, target), target);
    const dir = join(root, "modules", "catalog");
    renameSync(join(dir, "0001_init.sql"), join(dir, "0001_start.sql"));
    const plan = planMigrations(sources, target);
    expect(plan.changed[0]).toContain("catalog/0001_init.sql was renamed or deleted");
    expect(plan.add).toEqual([]);
  });

  it("refuses a new migration numbered at or below one the client has", () => {
    module("catalog", { "0002_stock.sql": "ALTER TABLE catalog_items ADD stock INTEGER;" });
    writeMigrations(planMigrations(sources, target), target);
    module("catalog", { "0002_colour.sql": "ALTER TABLE catalog_items ADD colour TEXT;" });
    const plan = planMigrations(sources, target);
    expect(plan.changed[0]).toContain("catalog/0002_colour.sql (new, but");
    expect(plan.add).toEqual([]);
  });

  it("accepts an older package version, and a module switched off and on", () => {
    module("catalog", { "0002_stock.sql": "ALTER TABLE catalog_items ADD stock INTEGER;" });
    writeMigrations(planMigrations(sources, target), target);
    expect(planMigrations(sources.slice(0, 1), target)).toMatchObject({ add: [], changed: [] });
    expect(planMigrations(sources, target)).toMatchObject({ add: [], changed: [], upToDate: 3 });
    rmSync(join(root, "modules", "catalog", "0002_stock.sql"));
    expect(planMigrations(sources, target)).toMatchObject({ add: [], changed: [] });
  });

  it("numbers after a client's own files too", () => {
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, "0007_adopt_old_tables.sql"), "-- one-off");
    expect(planMigrations(sources, target).add[0]?.file).toBe("0008_core__0001_init.sql");
    expect(readdirSync(target)).toHaveLength(1);
  });
});

describe("the package's own migrations", () => {
  const folder = join(PACKAGE_ROOT, "migrations");

  const modules = readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory());

  it.each(modules.map((entry) => entry.name))("%s: numbered without gaps, and creates only its own tables", (name) => {
    const files = readdirSync(join(folder, name)).filter((file) => file.endsWith(".sql")).sort();
    expect(files.map((file) => file.slice(0, 5))).toEqual(files.map((_, i) => `${String(i + 1).padStart(4, "0")}_`));
    for (const file of files) {
      const sql = readFileSync(join(folder, name, file), "utf8");
      for (const [, table] of sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?["`]?(\w+)/gi)) {
        expect(table?.startsWith(tablePrefix(name)), `${name}/${file} creates ${table}`).toBe(true);
      }
    }
  });
});
