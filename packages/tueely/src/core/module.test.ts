import { describe, expect, it } from "vitest";
import { defineModule, tablePrefix } from "./module.js";

describe("defineModule", () => {
  it("rejects names that can't be a table prefix", () => {
    expect(() => defineModule({ name: "Gift Cards", package: "x" })).toThrow("lowercase");
  });

  it("reserves core", () => {
    expect(() => defineModule({ name: "core", package: "x" })).toThrow("reserved");
  });

  it("requires settings and permissions to carry the module name", () => {
    expect(() => defineModule({ name: "catalog", package: "x", settings: { showSoldOut: { default: true } } })).toThrow(
      'must start with "catalog."',
    );
    expect(() => defineModule({ name: "catalog", package: "x", permissions: ["edit"] })).toThrow(
      'must start with "catalog."',
    );
  });
});

describe("tablePrefix", () => {
  it("turns hyphens into underscores", () => {
    expect(tablePrefix("gift-cards")).toBe("gift_cards_");
  });
});

describe("defineModule: routes", () => {
  it("requires route ids to carry the module name", () => {
    expect(() =>
      defineModule({ name: "catalog", package: "x", routes: [{ id: "index", path: "catalog", file: "a.js" }] }),
    ).toThrow('Route id "index"');
  });

  it("refuses a nav link to a route the module doesn't have", () => {
    expect(() => defineModule({ name: "catalog", package: "x", nav: [{ route: "catalog.index", label: "x" }] })).toThrow(
      "doesn't define",
    );
  });
});
