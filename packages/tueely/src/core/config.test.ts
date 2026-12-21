import { describe, expect, it } from "vitest";
import { defineConfig, resolveSite } from "./config.js";
import { defineModule } from "./module.js";
import { definePreset } from "./preset.js";

const catalog = defineModule({
  name: "catalog",
  package: "tueely",
  settings: { "catalog.showSoldOut": { default: true } },
  vocabulary: { "catalog.title": "Catalog", "catalog.item": "Item" },
  routes: [{ id: "catalog.index", path: "catalog", file: "dist/catalog.js" }],
  nav: [{ route: "catalog.index", label: "catalog.title" }],
});

const ordering = defineModule({
  name: "ordering",
  package: "tueely",
  requires: ["catalog"],
  vocabulary: { "ordering.board": "Order board" },
  routes: [{ id: "ordering.cart", path: "cart", file: "dist/cart.js" }],
});

const delivery = defineModule({ name: "delivery", package: "tueely", requires: ["ordering"] });

const restaurant = definePreset({
  name: "restaurant",
  vocabulary: { "catalog.title": "Menu", "catalog.item": "Dish" },
  paths: { "catalog.index": "menu" },
  settings: { "catalog.showSoldOut": false },
});

describe("resolveSite: modules", () => {
  it("sorts modules so each comes after what it requires", () => {
    const site = resolveSite(defineConfig({ site: { name: "Test" }, modules: [delivery, ordering, catalog] }));
    expect(site.modules.map((m) => m.name)).toEqual(["catalog", "ordering", "delivery"]);
  });

  it("explains a missing requirement", () => {
    expect(() => resolveSite({ site: { name: "Test" }, modules: [ordering] })).toThrow(
      'Module "ordering" requires "catalog". Add catalog() to the modules in the site config.',
    );
  });

  it("refuses a module listed twice", () => {
    expect(() => resolveSite({ site: { name: "Test" }, modules: [catalog, catalog] })).toThrow("listed twice");
  });

  it("refuses modules that require each other", () => {
    const a = defineModule({ name: "a", package: "a", requires: ["b"] });
    const b = defineModule({ name: "b", package: "b", requires: ["a"] });
    expect(() => resolveSite({ site: { name: "Test" }, modules: [a, b] })).toThrow("loop: a → b → a");
  });

  it("reports which modules are enabled, and core always", () => {
    const site = resolveSite({ site: { name: "Test" }, modules: [catalog] });
    expect(site.has("core")).toBe(true);
    expect(site.has("catalog")).toBe(true);
    expect(site.has("ordering")).toBe(false);
  });
});

describe("resolveSite: layers", () => {
  it("layers wording: module, then preset, then site", () => {
    const site = resolveSite({
      site: { name: "Test" },
      preset: restaurant,
      modules: [catalog, ordering],
      vocabulary: { "catalog.title": "Our food" },
    });
    expect(site.t("catalog.title")).toBe("Our food");
    expect(site.t("catalog.item")).toBe("Dish");
    expect(site.t("ordering.board")).toBe("Order board");
    expect(site.t("not.defined")).toBe("not.defined");
  });

  it("layers setting defaults: module, then preset, then site", () => {
    const base = { site: { name: "T" }, modules: [catalog] };
    expect(resolveSite(base).settingDefault("catalog.showSoldOut")).toBe(true);
    expect(resolveSite({ ...base, preset: restaurant }).settingDefault("catalog.showSoldOut")).toBe(false);
    expect(
      resolveSite({ ...base, preset: restaurant, settings: { "catalog.showSoldOut": true } }).settingDefault(
        "catalog.showSoldOut",
      ),
    ).toBe(true);
  });

  it("fills site defaults the config leaves out", () => {
    const site = resolveSite({ site: { name: "Test", currency: "KES" }, modules: [] });
    expect(site.site).toMatchObject({ name: "Test", currency: "KES", locale: "en-CA" });
  });
});

describe("resolveSite: routes and navigation", () => {
  it("uses the module's path, then the preset's, then the site's", () => {
    expect(resolveSite({ site: { name: "T" }, modules: [catalog] }).href("catalog.index")).toBe("/catalog");
    expect(resolveSite({ site: { name: "T" }, preset: restaurant, modules: [catalog] }).href("catalog.index")).toBe("/menu");
    expect(
      resolveSite({ site: { name: "T" }, preset: restaurant, modules: [catalog], paths: { "catalog.index": "/food/" } }).href(
        "catalog.index",
      ),
    ).toBe("/food");
  });

  it("refuses two pages on one path", () => {
    expect(() =>
      resolveSite({ site: { name: "T" }, modules: [catalog, ordering], paths: { "ordering.cart": "catalog" } }),
    ).toThrow('Routes "catalog.index" and "ordering.cart" both use the path "/catalog"');
  });

  it("builds navigation from modules, in the preset's words", () => {
    const site = resolveSite({ site: { name: "T" }, preset: restaurant, modules: [catalog] });
    expect(site.nav).toEqual([{ href: "/menu", label: "Menu" }]);
  });

  it("lets the site rewrite navigation", () => {
    const site = resolveSite({
      site: { name: "T" },
      modules: [catalog],
      nav: (links) => [{ href: "/", label: "Home" }, ...links],
    });
    expect(site.nav.map((link) => link.label)).toEqual(["Home", "Catalog"]);
  });

  it("explains an unknown route id", () => {
    expect(() => resolveSite({ site: { name: "T" }, modules: [] }).href("catalog.index")).toThrow("No enabled module");
  });
});

describe("resolveSite: site details", () => {
  it("has core's own wording, which presets and sites can change", () => {
    const plain = resolveSite({ site: { name: "T" }, modules: [] });
    expect(plain.t("core.openNow")).toBe("Open now");
    expect(plain.t("core.until", { time: "10:00 p.m." })).toBe("until 10:00 p.m.");
    const site = resolveSite({ site: { name: "T" }, modules: [], vocabulary: { "core.openNow": "We're open" } });
    expect(site.t("core.openNow")).toBe("We're open");
  });

  it("takes the business type from the site, then the preset, else LocalBusiness", () => {
    const food = definePreset({ name: "food", businessType: "Restaurant" });
    expect(resolveSite({ site: { name: "T" }, modules: [] }).businessType).toBe("LocalBusiness");
    expect(resolveSite({ site: { name: "T" }, preset: food, modules: [] }).businessType).toBe("Restaurant");
    expect(resolveSite({ site: { name: "T", businessType: "Bakery" }, preset: food, modules: [] }).businessType).toBe("Bakery");
  });

  it("checks opening hours when the Worker starts, not when a visitor arrives", () => {
    expect(resolveSite({ site: { name: "T" }, modules: [] }).openingHours).toBeNull();
    const site = resolveSite({ site: { name: "T", hours: { tue: "09:00-17:00" } }, modules: [] });
    expect(site.openingHours?.tue).toEqual([{ opens: 540, closes: 1020 }]);
    expect(() => resolveSite({ site: { name: "T", hours: { tue: "9 to 5" } }, modules: [] })).toThrow('Opening hours for "tue"');
  });

  it.each([
    [{ timezone: "Toronto" }, 'site.timezone must be an IANA time zone such as "America/Toronto", not "Toronto".'],
    [{ url: "demo.example" }, 'site.url must be the full address the site is served at, like "https://example.com", not "demo.example".'],
    [{ url: "ftp://demo.example" }, "site.url must be the full address"],
    [{ businessType: "restaurant" }, 'site.businessType must be a schema.org type such as "Restaurant"'],
  ])("explains a mistake in the site details: %o", (info, message) => {
    expect(() => resolveSite({ site: { name: "T", ...info }, modules: [] })).toThrow(message);
  });

  it("lists the home page and every module page in the sitemap", () => {
    const withParams = defineModule({
      name: "pages",
      package: "tueely",
      routes: [
        { id: "pages.index", path: "pages", file: "dist/pages.js" },
        { id: "pages.page", path: "pages/:slug", file: "dist/page.js" },
      ],
    });
    const site = resolveSite({ site: { name: "T" }, preset: restaurant, modules: [catalog, withParams] });
    expect(site.sitemapPaths).toEqual(["/", "/menu", "/pages"]);
  });

  it("lets the site add its own pages to the sitemap, once each", () => {
    const site = resolveSite({ site: { name: "T" }, modules: [catalog], sitemap: (paths) => [...paths, "/visit", "/catalog"] });
    expect(site.sitemapPaths).toEqual(["/", "/catalog", "/visit"]);
    expect(() => resolveSite({ site: { name: "T" }, modules: [], sitemap: () => ["visit"] })).toThrow('Sitemap paths start with "/"');
  });
});
