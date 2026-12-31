import { describe, expect, it } from "vitest";
import { hasToc, TOC_KINDS, tocOn } from "./page-features";
import file from "./page-features.json";

describe("page-features.json", () => {
  it("names exactly the kinds of page that can have the feature", () => {
    expect(Object.keys(file).sort()).toEqual([...TOC_KINDS].sort());
  });

  it("has only known features, each with a whole number from 1", () => {
    for (const [kind, features] of Object.entries(file)) {
      expect(Object.keys(features), kind).toEqual(["toc"]);
      expect(Object.keys(features.toc).sort(), kind).toEqual(["from", "on"]);
      expect(typeof features.toc.on, kind).toBe("boolean");
      expect(Object.keys(features.toc.from).sort(), kind).toEqual(["computer", "phone"]);
      for (const from of Object.values(features.toc.from)) {
        expect(Number.isInteger(from) && from >= 1, kind).toBe(true);
      }
    }
  });
});

describe("tocOn", () => {
  const rule = { on: true, from: { phone: 3, computer: 5 } };

  it("shows the list on each device from its own number of titles", () => {
    expect(tocOn("opponent", 2, rule)).toEqual({ phone: false, computer: false });
    expect(tocOn("opponent", 3, rule)).toEqual({ phone: true, computer: false });
    expect(tocOn("opponent", 5, rule)).toEqual({ phone: true, computer: true });
  });

  it("shows it on a computer alone when that number is the lower", () => {
    const wide = { on: true, from: { phone: 5, computer: 3 } };
    expect(tocOn("season", 4, wide)).toEqual({ phone: false, computer: true });
  });

  it("shows none when the kind is off, however many", () => {
    expect(tocOn("songs", 9, { ...rule, on: false })).toEqual({ phone: false, computer: false });
  });
});

describe("hasToc", () => {
  it("is false for a kind that cannot have one", () => {
    expect(hasToc("game")).toBe(false);
  });
});
