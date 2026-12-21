import { describe, expect, it } from "vitest";
import { minorToDecimal } from "../core/index.js";
import { formatPrice } from "./price.js";

describe("formatPrice", () => {
  it("uses the currency's minor unit", () => {
    expect(formatPrice(1250, "CAD", "en-CA")).toBe("$12.50");
    expect(formatPrice(500, "JPY", "en-CA")).toBe("JP¥500"); // yen has no minor unit
  });

  it("shows the same amount search engines are given", () => {
    for (const [minor, currency] of [[1795, "CAD"], [1500, "JPY"], [1234, "KWD"]] as const) {
      expect(formatPrice(minor, currency, "en").replace(/,/g, "")).toContain(minorToDecimal(minor, currency));
    }
  });
});
