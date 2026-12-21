import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { resolveSite } from "../core/index.js";
import { SiteFooter } from "./site-footer.js";
import { SiteHeader } from "./site-header.js";

const { site } = resolveSite({ site: { name: "Demo Kitchen", tagline: "Since 1999", logo: "/logo.svg" }, modules: [] });
const nav = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
];

describe("SiteHeader", () => {
  const render = (at: string) =>
    renderToStaticMarkup(
      <MemoryRouter initialEntries={[at]}>
        <SiteHeader site={site} nav={nav}>
          <span>Open now</span>
        </SiteHeader>
      </MemoryRouter>,
    );

  it("links the name, tagline and logo home, and shows the navigation and children", () => {
    const html = render("/menu");
    expect(html).toMatch(/<a class="flex items-center gap-3" href="\/"[^>]*><img src="\/logo.svg"/);
    expect(html).toContain("Demo Kitchen");
    expect(html).toContain("Since 1999");
    expect(html).toContain('<nav aria-label="Main">');
    expect(html).toContain("<span>Open now</span>");
  });

  it("marks the page you're on, and Home only on the home page", () => {
    const onMenu = render("/menu");
    expect(onMenu).toMatch(/aria-current="page"[^>]*href="\/menu"/);
    expect(onMenu).not.toMatch(/aria-current="page"[^>]*href="\/"/);
    expect(render("/")).toMatch(/aria-current="page"[^>]*href="\/"/);
  });
});

describe("SiteFooter", () => {
  it("shows its children above the copyright line", () => {
    const html = renderToStaticMarkup(
      <SiteFooter site={site}>
        <p>12 Example Street</p>
      </SiteFooter>,
    );
    expect(html).toContain("<p>12 Example Street</p>");
    expect(html).toMatch(/© \d{4} Demo Kitchen/);
  });
});
