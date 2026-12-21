import { describe, expect, it } from "vitest";
import { createTranslator, mergeVocabulary } from "./vocabulary.js";

describe("createTranslator", () => {
  it("fills placeholders and leaves unknown ones alone", () => {
    const t = createTranslator({ "ordering.ready": "Order {number} is ready, {name}" });
    expect(t("ordering.ready", { number: 42 })).toBe("Order 42 is ready, {name}");
  });

  it("lets later layers win", () => {
    const t = createTranslator(mergeVocabulary({ a: "one" }, undefined, { a: "two" }));
    expect(t("a")).toBe("two");
  });
});
