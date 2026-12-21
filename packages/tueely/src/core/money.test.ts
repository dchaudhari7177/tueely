import { describe, expect, it } from "vitest";
import { currencyDigits, minorToDecimal } from "./money.js";

describe("money", () => {
  it("knows how many decimal places a currency uses", () => {
    expect(currencyDigits("CAD")).toBe(2);
    expect(currencyDigits("JPY")).toBe(0);
    expect(currencyDigits("KWD")).toBe(3);
  });

  it("writes minor units as a plain decimal", () => {
    expect(minorToDecimal(1795, "CAD")).toBe("17.95");
    expect(minorToDecimal(5, "CAD")).toBe("0.05");
    expect(minorToDecimal(0, "CAD")).toBe("0.00");
    expect(minorToDecimal(-250, "CAD")).toBe("-2.50");
    expect(minorToDecimal(1500, "JPY")).toBe("1500");
    expect(minorToDecimal(1234, "KWD")).toBe("1.234");
  });

  it("refuses a price that isn't a whole number of minor units", () => {
    expect(() => minorToDecimal(17.95, "CAD")).toThrow("must be a whole number");
  });
});
