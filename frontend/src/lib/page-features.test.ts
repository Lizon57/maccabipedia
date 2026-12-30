import { describe, expect, it } from "vitest";
import { hasToc, TOC_KINDS, tocParts } from "./page-features";
import file from "./page-features.json";
import { onePlace } from "./page-toc";

const parts = (count: number) =>
  Array.from({ length: count }, (_, index) => onePlace(`part-${index}`, `חלק ${index}`));

describe("page-features.json", () => {
  it("names exactly the kinds of page that can have the feature", () => {
    expect(Object.keys(file).sort()).toEqual([...TOC_KINDS].sort());
  });

  it("has only known features, each with a whole number from 1", () => {
    for (const [kind, features] of Object.entries(file)) {
      expect(Object.keys(features), kind).toEqual(["toc"]);
      expect(Object.keys(features.toc).sort(), kind).toEqual(["from", "on"]);
      expect(typeof features.toc.on, kind).toBe("boolean");
      expect(Number.isInteger(features.toc.from) && features.toc.from >= 1, kind).toBe(true);
    }
  });
});

describe("tocParts", () => {
  it("shows the list from the number of titles the file asks for", () => {
    expect(tocParts("opponent", parts(4), { on: true, from: 5 })).toEqual([]);
    expect(tocParts("opponent", parts(5), { on: true, from: 5 })).toHaveLength(5);
  });

  it("counts titles, not the places inside one", () => {
    const [part] = parts(1);
    if (part === undefined) throw new Error("no part");
    const entries = ["א", "ב", "ג"].map((label) => ({ id: label, label, count: null }));
    expect(tocParts("season", [{ ...part, entries }], { on: true, from: 2 })).toEqual([]);
  });

  it("shows none when the kind is off, however many", () => {
    expect(tocParts("songs", parts(9), { on: false, from: 1 })).toEqual([]);
  });
});

describe("hasToc", () => {
  it("is false for a kind that cannot have one", () => {
    expect(hasToc("game")).toBe(false);
  });
});
