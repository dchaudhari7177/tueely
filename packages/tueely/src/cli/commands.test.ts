import { describe, expect, it } from "vitest";
import { helpText } from "./commands.js";

describe("helpText", () => {
  it("lists every command and marks unbuilt ones", () => {
    const text = helpText("1.2.3");
    expect(text).toContain("tueely 1.2.3");
    expect(text).toMatch(/^ {2}migrations \[--check\] +Copy/m);
    expect(text).toMatch(/^ {2}new <client> .*\(not yet\)/m);
  });
});
