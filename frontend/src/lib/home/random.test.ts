import { describe, expect, it } from "vitest";
import { parseRandomKind, pickOne } from "./random";

describe("pickOne", () => {
  it("reaches the first and the last, and gives null of none", () => {
    expect(pickOne(["a", "b", "c"], 0)).toBe("a");
    expect(pickOne(["a", "b", "c"], 0.999)).toBe("c");
    expect(pickOne([], 0.5)).toBeNull();
  });
});

describe("parseRandomKind", () => {
  it("knows the kinds with many pages only", () => {
    expect(parseRandomKind("game")).toBe("game");
    expect(parseRandomKind("cabinet")).toBeNull();
    expect(parseRandomKind("toString")).toBeNull();
  });
});
