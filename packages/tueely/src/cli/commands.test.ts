import { describe, expect, it } from "vitest";
import { helpText, parseCommand } from "./commands.js";

describe("parseCommand", () => {
  it("only checks migrations when requested", () => {
    expect(parseCommand(["migrations"])).toEqual({ command: "migrations", checkOnly: false });
    expect(parseCommand(["migrations", "--check"])).toEqual({ command: "migrations", checkOnly: true });
  });

  it("rejects a typo instead of silently switching to copy mode", () => {
    expect(() => parseCommand(["migrations", "--chek"])).toThrow(/--chek.*migrations.*--check/);
  });

  it("rejects extra words and options for the wrong command", () => {
    expect(() => parseCommand(["migrations", "extra"])).toThrow(/extra/);
    expect(() => parseCommand(["help", "--check"])).toThrow(/--check/);
  });
});

describe("helpText", () => {
  it("lists every command and marks unbuilt ones", () => {
    const text = helpText("1.2.3");
    expect(text).toContain("tueely 1.2.3");
    expect(text).toMatch(/^ {2}migrations \[--check\] +Copy/m);
    expect(text).toMatch(/^ {2}new <client> .*\(not yet\)/m);
  });
});
