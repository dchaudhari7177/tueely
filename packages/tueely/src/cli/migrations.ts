import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ResolvedSite } from "../core/index.js";
import { PACKAGE_ROOT, packageRoot } from "../node/package-root.js";

/**
 * Module migrations, turned into ordinary Wrangler migrations.
 *
 * Each module keeps its own numbered SQL files (migrations/catalog/0001_init.sql).
 * `tueely migrations` copies any the client folder doesn't have yet into its
 * migrations/ folder, numbered after the ones already there:
 *
 *   migrations/0001_core__0001_init.sql
 *   migrations/0002_catalog__0001_init.sql
 *   migrations/0003_ordering__0001_init.sql   ← added when the site enabled ordering
 *
 * Wrangler then applies and tracks them as usual (wrangler d1 migrations
 * apply). The files are committed, so a package upgrade shows up in the
 * client's pull request as new migration files to review.
 */

export interface MigrationSource {
  readonly module: string;
  /** Absolute folder holding the module's numbered .sql files. */
  readonly dir: string;
}

export interface MigrationPlan {
  /** New files to write, in order. */
  readonly add: ReadonlyArray<{ readonly file: string; readonly content: string }>;
  /** Shipped migrations that were edited, renamed, deleted or inserted before: never allowed. */
  readonly changed: readonly string[];
  readonly upToDate: number;
}

const GENERATED = /^(\d{4})_([a-z][a-z0-9-]*)__(.+\.sql)$/;
const HEADER = "-- tueely:";

export function migrationSources(site: ResolvedSite, clientRoot: string): MigrationSource[] {
  const sources: MigrationSource[] = [{ module: "core", dir: join(PACKAGE_ROOT, "migrations/core") }];
  for (const mod of site.modules) {
    if (mod.migrations) sources.push({ module: mod.name, dir: resolve(packageRoot(mod.package, clientRoot), mod.migrations) });
  }
  return sources;
}

export function planMigrations(sources: readonly MigrationSource[], targetDir: string): MigrationPlan {
  const existing = new Map<string, string>();
  let next = 1;
  if (existsSync(targetDir)) {
    for (const file of readdirSync(targetDir)) {
      const match = GENERATED.exec(file);
      const number = Number(/^(\d{4})_/.exec(file)?.[1] ?? 0);
      next = Math.max(next, number + 1);
      if (match) existing.set(`${match[2]}/${match[3]}`, file);
    }
  }

  const add: Array<{ file: string; content: string }> = [];
  const changed: string[] = [];
  let upToDate = 0;

  for (const source of sources) {
    if (!existsSync(source.dir)) throw new Error(`Module "${source.module}" has no migrations folder at ${source.dir}.`);
    const files = readdirSync(source.dir).filter((file) => file.endsWith(".sql")).sort();
    const copies = [...existing].filter(([key]) => key.startsWith(`${source.module}/`));
    const newest = Math.max(0, ...files.map((file) => numberOf(file, source.module)));
    const newestCopied = Math.max(0, ...copies.map(([key]) => numberOf(key.slice(source.module.length + 1), source.module)));

    // A copy the module no longer has was renamed or deleted. One numbered
    // above everything the module has is fine: the client went back to an
    // older package version.
    for (const [key, copied] of copies) {
      const file = key.slice(source.module.length + 1);
      if (!files.includes(file) && numberOf(file, source.module) <= newest) {
        changed.push(`${copied} (${key} was renamed or deleted)`);
      }
    }

    for (const file of files) {
      const body = readFileSync(join(source.dir, file), "utf8");
      const copied = existing.get(`${source.module}/${file}`);
      if (copied) {
        if (stripHeader(readFileSync(join(targetDir, copied), "utf8")) === body) upToDate++;
        else changed.push(`${copied} (from ${source.module}/${file})`);
        continue;
      }
      if (numberOf(file, source.module) <= newestCopied) {
        changed.push(`${source.module}/${file} (new, but this client already has ${source.module} migrations up to ${String(newestCopied).padStart(4, "0")})`);
        continue;
      }
      const name = `${String(next++).padStart(4, "0")}_${source.module}__${file}`;
      add.push({
        file: name,
        content: `${HEADER} from ${source.module}/${file}. Written by "tueely migrations": change the module, never this file.\n${body}`,
      });
    }
  }

  return { add, changed, upToDate };
}

export function writeMigrations(plan: MigrationPlan, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  for (const { file, content } of plan.add) writeFileSync(join(targetDir, file), content);
}

function numberOf(file: string, module: string): number {
  const number = /^(\d{4})_/.exec(file)?.[1];
  if (!number) throw new Error(`Migration ${module}/${file} must start with a four-digit number, like 0002_add_stock.sql.`);
  return Number(number);
}

function stripHeader(text: string): string {
  return text.startsWith(HEADER) ? text.slice(text.indexOf("\n") + 1) : text;
}
