import { describe, expect, it } from "vitest";
import { resolveSite } from "../core/index.js";
import { catalog } from "../modules/catalog/index.js";
import { restaurant, retail } from "./index.js";

describe("presets", () => {
  it("give the same module a restaurant's or a shop's words and paths", () => {
    const food = resolveSite({ site: { name: "Café" }, preset: restaurant(), modules: [catalog()] });
    const shop = resolveSite({ site: { name: "Shop" }, preset: retail(), modules: [catalog()] });
    expect(food.nav).toEqual([{ href: "/menu", label: "Menu" }]);
    expect(shop.nav).toEqual([{ href: "/products", label: "Products" }]);
  });

  it("tell search engines what kind of business it is", () => {
    expect(resolveSite({ site: { name: "Café" }, preset: restaurant(), modules: [] }).businessType).toBe("Restaurant");
    expect(resolveSite({ site: { name: "Shop" }, preset: retail(), modules: [] }).businessType).toBe("Store");
  });
});
