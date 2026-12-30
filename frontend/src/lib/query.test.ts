import { describe, expect, it } from "vitest";
import { firstValue, isRepeated, readDecade, readOneOf, readShown } from "./query";

describe("a parameter", () => {
  it("is trimmed, the first of a repeated one, and empty when missing", () => {
    const params = { q: " באזל ", kind: ["cups ", "league"], one: ["x"], none: [] };
    expect(["q", "kind", "one", "none", "missing"].map((name) => firstValue(params, name))).toEqual(
      ["באזל", "cups", "x", "", ""],
    );
    expect(["q", "kind", "one", "none"].map((name) => isRepeated(params, name))).toEqual([
      false,
      true,
      false,
      false,
    ]);
  });
});

describe("a value", () => {
  it("is null when it is not known", () => {
    expect(readOneOf(["home", "away"], "away")).toBe("away");
    expect(readOneOf(["home", "away"], "")).toBeNull();
    expect(["1990", "2020", "1995", "1800", "990", ""].map(readDecade)).toEqual([
      1990,
      2020,
      null,
      null,
      null,
      null,
    ]);
  });

  it("shows the first step at least", () => {
    expect(["90", "5", "x", "", "12345"].map((text) => readShown(text, 30))).toEqual([
      90, 30, 30, 30, 30,
    ]);
  });
});
