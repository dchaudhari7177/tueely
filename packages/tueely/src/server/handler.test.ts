import type { ServerBuild } from "react-router";
import { describe, expect, it } from "vitest";
import { defineConfig, defineModule } from "../core/index.js";
import { createTueelyHandler, type TueelyHandlerOptions } from "./handler.js";

const catalog = defineModule({
  name: "catalog",
  package: "tueely",
  routes: [{ id: "catalog.index", path: "menu", file: "dist/catalog.js" }],
});

const config = defineConfig({ site: { name: "Demo", url: "https://demo.example" }, modules: [catalog], sitemap: (paths) => [...paths, "/visit"] });
const env = { DB: {} };
const ctx = { waitUntil: () => {} };

// Pages go to React Router, which loads the build first. These tests never
// render a page: a build that throws shows a request was passed on.
const worker = (options: Partial<TueelyHandlerOptions> = {}) =>
  createTueelyHandler({
    config,
    build: (): ServerBuild => {
      throw new Error("passed to React Router");
    },
    ...options,
  });

describe("createTueelyHandler: robots.txt and sitemap.xml", () => {
  it("serves robots.txt pointing at the sitemap", async () => {
    const response = await worker().fetch(new Request("https://demo.example/robots.txt"), env, ctx);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(await response.text()).toBe("User-agent: *\nAllow: /\n\nSitemap: https://demo.example/sitemap.xml\n");
  });

  it("serves sitemap.xml with every page, and the site's own", async () => {
    const response = await worker().fetch(new Request("https://demo.example/sitemap.xml"), env, ctx);
    expect(response.headers.get("Content-Type")).toBe("application/xml; charset=utf-8");
    const xml = await response.text();
    expect(xml).toContain("<loc>https://demo.example/</loc>");
    expect(xml).toContain("<loc>https://demo.example/menu</loc>");
    expect(xml).toContain("<loc>https://demo.example/visit</loc>");
  });

  it("uses the site's url even when the request came in on another address", async () => {
    const response = await worker().fetch(new Request("https://tueely-demo.workers.dev/robots.txt"), env, ctx);
    expect(await response.text()).toContain("Sitemap: https://demo.example/sitemap.xml");
  });

  it("adds the same security headers as every other response", async () => {
    const response = await worker().fetch(new Request("https://demo.example/robots.txt"), env, ctx);
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600");
  });

  it("answers HEAD without a body", async () => {
    const response = await worker().fetch(new Request("https://demo.example/sitemap.xml", { method: "HEAD" }), env, ctx);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("");
  });

  it("passes everything else, and other methods, to React Router", async () => {
    await expect(worker().fetch(new Request("https://demo.example/menu"), env, ctx)).rejects.toThrow("passed to React Router");
    await expect(
      worker().fetch(new Request("https://demo.example/robots.txt", { method: "POST" }), env, ctx),
    ).rejects.toThrow("passed to React Router");
  });

  it("can be switched off", async () => {
    await expect(
      worker({ seoFiles: false }).fetch(new Request("https://demo.example/robots.txt"), env, ctx),
    ).rejects.toThrow("passed to React Router");
  });
});

describe("createTueelyHandler: setup", () => {
  it("explains a missing database binding", async () => {
    await expect(worker().fetch(new Request("https://demo.example/menu"), {}, ctx)).rejects.toThrow(
      'No D1 database bound as "DB". Add it to d1_databases in wrangler.jsonc.',
    );
  });

  it("checks the config when the Worker starts", () => {
    expect(() => worker({ config: { site: { name: "T", hours: { tue: "nine to five" } }, modules: [] } })).toThrow(
      'Opening hours for "tue"',
    );
  });
});
