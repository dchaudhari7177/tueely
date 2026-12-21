import { RouterContextProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveSite, type SiteConfig } from "../core/index.js";
import { getPageMeta, getSiteData, getTueely, tueelyContext } from "./context.js";
import type { Database } from "./database.js";
import { createSettings } from "./settings.js";

function contextFor(config: SiteConfig): RouterContextProvider {
  const site = resolveSite(config);
  const db = {} as Database;
  const context = new RouterContextProvider();
  context.set(tueelyContext, { site, db, settings: createSettings(db, site), env: {}, waitUntil: () => {} });
  return context;
}

const config: SiteConfig = {
  site: {
    name: "Demo Kitchen",
    description: "North Indian cooking in Toronto.",
    timezone: "America/Toronto",
    hours: { mon: "closed", tue: "11:30-14:30, 17:00-22:00" },
    contact: { phone: "+1 416 555 0123", address: { street: "12 Example Street", city: "Toronto", region: "ON" } },
  },
  modules: [],
};

afterEach(() => {
  vi.useRealTimers();
});

describe("getTueely", () => {
  it("explains what's missing when the handler isn't set up", () => {
    expect(() => getTueely(new RouterContextProvider())).toThrow("workers/app.ts must export createTueelyHandler");
  });
});

describe("getSiteData", () => {
  it("gives the root layout the site, its navigation, hours and contact details", () => {
    vi.useFakeTimers({ now: new Date("2026-12-22T12:00:00-05:00") }); // a Tuesday, at lunch
    const data = getSiteData(contextFor(config), new Request("https://demo.example/"));
    expect(data.site.name).toBe("Demo Kitchen");
    expect(data.nav).toEqual([]);
    expect(data.hours?.status).toEqual({ open: true, label: "Open now", detail: "until 2:30 p.m." });
    expect(data.hours?.week[1]).toMatchObject({ name: "Tuesday", isToday: true });
    expect(data.contact?.phone).toEqual({ label: "Phone", text: "+1 416 555 0123", href: "tel:+14165550123" });
    expect(data.structuredData).toMatchObject({ "@type": "LocalBusiness", url: "https://demo.example/", telephone: "+1 416 555 0123" });
  });

  it("works out whether the business is open when the page is served", () => {
    vi.useFakeTimers({ now: new Date("2026-12-21T12:00:00-05:00") }); // Monday: closed
    expect(getSiteData(contextFor(config)).hours?.status).toEqual({
      open: false,
      label: "Closed now",
      detail: "opens tomorrow at 11:30 a.m.",
    });
  });

  it("gives null for hours and contact the config doesn't have", () => {
    const data = getSiteData(contextFor({ site: { name: "Plain" }, modules: [] }));
    expect(data.hours).toBeNull();
    expect(data.contact).toBeNull();
    expect(data.structuredData).toEqual({ "@context": "https://schema.org", "@type": "LocalBusiness", name: "Plain" });
  });
});

describe("getPageMeta", () => {
  it("uses the request's address and path, without the query string", () => {
    const tags = getPageMeta(contextFor(config), new Request("https://demo.example/menu?tag=vegan"), { title: "Menu" });
    expect(tags).toContainEqual({ title: "Menu · Demo Kitchen" });
    expect(tags).toContainEqual({ tagName: "link", rel: "canonical", href: "https://demo.example/menu" });
  });

  it("prefers the site's url to the address the request came in on", () => {
    const context = contextFor({ ...config, site: { ...config.site, url: "https://demo.example" } });
    const tags = getPageMeta(context, new Request("https://tueely-demo.workers.dev/visit"), { title: "Visit" });
    expect(tags).toContainEqual({ property: "og:url", content: "https://demo.example/visit" });
  });
});
