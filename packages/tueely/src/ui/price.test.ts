import { describe, expect, it } from "vitest";
import { formatPrice } from "./price.js";

describe("formatPrice", () => {
  it("uses the currency's minor unit", () => {
    expect(formatPrice(1250, "CAD", "en-CA")).toBe("$12.50");
    expect(formatPrice(500, "JPY", "en-CA")).toBe("JP¥500"); // yen has no minor unit
  });
});
