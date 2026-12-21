import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { renderToString } from "react-dom/server";
import { createStaticHandler, createStaticRouter, RouterContextProvider, StaticRouterProvider, type MetaArgs } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { resolveSite } from "../../../core/index.js";
import { PACKAGE_ROOT } from "../../../node/package-root.js";
import { restaurant } from "../../../presets/index.js";
import { createSettings, tueelyContext, type Database, type Statement } from "../../../server/index.js";
import { catalog } from "../index.js";
import CatalogPage, { loader, meta } from "./catalog-page.js";

// The page as the Worker renders it: its real loader on a real SQLite
// database (D1 is SQLite) with the core and catalog migrations, rendered
// on the server by React Router.
let sqlite: DatabaseSync;
let db: Database;

beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  for (const folder of ["migrations/core", "migrations/catalog"]) {
    const dir = join(PACKAGE_ROOT, folder);
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".sql")).sort()) {
      sqlite.exec(readFileSync(join(dir, file), "utf8"));
    }
  }
  // Same stand-in for D1 as server.test.ts.
  const statement = (sql: string, values: unknown[] = []): Statement => ({
    bind: (...next) => statement(sql, next),
    all: async <T,>() => ({ results: sqlite.prepare(sql).all(...(values as SQLInputValue[])) as T[] }),
    first: async <T,>() => (sqlite.prepare(sql).get(...(values as SQLInputValue[])) as T | undefined) ?? null,
    run: async () => sqlite.prepare(sql).run(...(values as SQLInputValue[])),
  });
  db = { prepare: (sql) => statement(sql), batch: async () => [] };

  sqlite.exec(`
    INSERT INTO catalog_categories (id, name, position) VALUES ('starters', 'Starters', 1), ('mains', 'Mains', 2);
    INSERT INTO catalog_items (id, category_id, name, price_minor, position, is_sold_out, tags) VALUES
      ('samosa', 'starters', 'Samosa', 650, 1, 0, '["vegetarian"]'),
      ('wings', 'starters', 'Wings', 1200, 2, 0, '["spicy","chef-special"]'),
      ('curry', 'mains', 'Butter chicken', 1795, 1, 1, '["gluten-free"]');
  `);
});

async function render(url: string, settings: Record<string, unknown> = {}) {
  const site = resolveSite({
    site: { name: "Demo Kitchen", url: "https://demo.example" },
    preset: restaurant(),
    modules: [catalog()],
    settings,
  });
  const context = new RouterContextProvider();
  context.set(tueelyContext, { site, db, settings: createSettings(db, site), env: {}, waitUntil: () => {} });

  const handler = createStaticHandler([{ id: "menu", path: "/menu", loader, Component: CatalogPage }]);
  const result = await handler.query(new Request(url), { requestContext: context });
  if (result instanceof Response) throw new Error(`Expected a page, got a ${result.status} response.`);
  const html = renderToString(<StaticRouterProvider router={createStaticRouter(handler.dataRoutes, result)} context={result} hydrate={false} />);
  return { html, data: result.loaderData.menu as Awaited<ReturnType<typeof loader>> };
}

describe("catalog page", () => {
  it("shows every section and item, with prices, tags and sold-out items", async () => {
    const { html } = await render("https://demo.example/menu");
    expect(html).toContain("Starters");
    expect(html).toContain("Butter chicken");
    expect(html).toContain("$17.95");
    expect(html).toContain("Sold out today");
    // Tag words come from the wording, or from the tag itself.
    expect(html).toContain(">Vegetarian</li>");
    expect(html).toContain(">Chef special</li>");
  });

  it("offers a filter link for each tag, and All", async () => {
    const { html } = await render("https://demo.example/menu");
    expect(html).toContain('<nav aria-label="Filter"');
    expect(html).toMatch(/<a aria-current="page"[^>]*href="\/menu"[^>]*>All<\/a>/);
    expect(html).toContain('href="/menu?tag=vegetarian"');
    expect(html).toContain('href="/menu?tag=chef-special"');
  });

  it("shows only the items with the chosen tag", async () => {
    const { html } = await render("https://demo.example/menu?tag=spicy");
    expect(html).toContain("Wings");
    expect(html).not.toContain("Samosa</h3>");
    expect(html).not.toContain("Butter chicken</h3>");
    expect(html).toMatch(/<a aria-current="page"[^>]*href="\/menu\?tag=spicy"/);
  });

  it("shows everything for a tag no item has", async () => {
    const { html, data } = await render("https://demo.example/menu?tag=nothing");
    expect(data.tag).toBeNull();
    expect(html).toContain("Samosa</h3>");
  });

  it("leaves out the section bar unless the setting is on", async () => {
    expect((await render("https://demo.example/menu")).html).not.toContain('aria-label="Sections"');
    const { html } = await render("https://demo.example/menu", { "catalog.sectionNav": true });
    expect(html).toContain('<nav aria-label="Sections"');
    expect(html).toContain('href="#section-1"');
    expect(html).toContain('id="section-2"');
  });

  it("follows the owner's settings over the site's defaults", async () => {
    sqlite.exec(`INSERT INTO core_settings (key, value) VALUES ('catalog.sectionNav', 'true'), ('catalog.showPrices', 'false')`);
    const { html, data } = await render("https://demo.example/menu");
    expect(html).toContain('aria-label="Sections"');
    expect(html).not.toContain("$");
    expect(JSON.stringify(data.structuredData)).not.toContain("price");
  });

  it("tells search engines about the menu and the page", async () => {
    const { html, data } = await render("https://demo.example/menu?tag=spicy");
    expect(html).toContain('<script type="application/ld+json">{"@context":"https://schema.org","@type":"Menu"');
    // The structured data and canonical address are for the whole menu, not the filtered view.
    expect(data.structuredData).toMatchObject({ url: "https://demo.example/menu" });
    expect(JSON.stringify(data.structuredData)).toContain("Samosa");
    const tags = meta({ loaderData: data } as MetaArgs<typeof loader>);
    expect(tags).toContainEqual({ title: "Menu · Demo Kitchen" });
    expect(tags).toContainEqual({ tagName: "link", rel: "canonical", href: "https://demo.example/menu" });
  });
});
