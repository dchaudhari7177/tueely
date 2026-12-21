// Use default settings from the preset, then override with site's own defaults, then override with stored values.
import type { ResolvedSite } from "../core/index.js";
import type { Database } from "./database.js";

export interface Settings {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
}

export function createSettings(db: Database, site: ResolvedSite): Settings {
  // Read every row once per request, on first use.
  let stored: Promise<Map<string, unknown>> | undefined;
  const load = () =>
    (stored ??= db
      .prepare("SELECT key, value FROM core_settings")
      .all<{ key: string; value: string }>()
      .then(({ results }) => new Map(results.map((row) => [row.key, JSON.parse(row.value) as unknown]))));

  return {
    async get<T>(key: string) {
      const rows = await load();
      return (rows.has(key) ? rows.get(key) : site.settingDefault(key)) as T | undefined;
    },
    async set(key, value) {
      await db
        .prepare(
          "INSERT INTO core_settings (key, value, updated_at) VALUES (?1, ?2, ?3) " +
            "ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
        )
        .bind(key, JSON.stringify(value), new Date().toISOString())
        .run();
      stored = undefined;
    },
  };
}
