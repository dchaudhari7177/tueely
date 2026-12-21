import { describe, expect, it } from "vitest";
import { resolveSite } from "../../core/index.js";
import { __CAMEL__ } from "./index.js";

describe("__NAME__", () => {
  it("can be enabled on a site", () => {
    const site = resolveSite({ site: { name: "Test" }, modules: [__CAMEL__()] });
    expect(site.has("__NAME__")).toBe(true);
    expect(site.t("__NAME__.title")).toBe("__TITLE__");
  });
});
