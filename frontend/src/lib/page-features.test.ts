import { describe, expect, it } from "vitest";
import { hasToc, TILE_KINDS, TOC_KINDS, type TocRule, tileLook, tocOn } from "./page-features";
import file from "./page-features.json";
import schema from "./page-features.schema.json";

const { $schema, ...pages } = file;

const KINDS = [...new Set<string>([...TOC_KINDS, ...TILE_KINDS])].sort();
const has = (kinds: readonly string[], kind: string) => kinds.includes(kind);

describe("page-features.json", () => {
  it("names exactly the kinds of page that can have a feature, as its schema does", () => {
    expect($schema).toBe("./page-features.schema.json");
    expect(Object.keys(pages).sort()).toEqual(KINDS);
    expect(Object.keys(schema.properties).sort()).toEqual(["$schema", ...KINDS].sort());
    expect([...schema.required].sort()).toEqual(KINDS);
  });

  it("has on each page the features of its kind and no other", () => {
    for (const [kind, features] of Object.entries(pages)) {
      const expected = [
        ...(has(TOC_KINDS, kind) ? ["contents"] : []),
        ...(has(TILE_KINDS, kind) ? ["tile"] : []),
      ];
      expect(Object.keys(features).sort(), kind).toEqual(expected);
    }
  });

  it("has each contents list off or with a whole number from 1 for each device", () => {
    for (const kind of TOC_KINDS) {
      const rule: TocRule = pages[kind].contents;
      if (typeof rule === "string") {
        expect(rule, kind).toBe("off");
        continue;
      }
      expect(Object.keys(rule).sort(), kind).toEqual(["computer", "phone"]);
      for (const from of Object.values(rule)) {
        expect(Number.isInteger(from) && from >= 1, kind).toBe(true);
      }
    }
  });

  it("names a look that exists, and the poster for songs", () => {
    for (const kind of TILE_KINDS) {
      expect(["scoreboard", "poster"], kind).toContain(pages[kind].tile);
    }
    expect(pages.songs.tile).toBe("poster");
  });
});

describe("tileLook", () => {
  it("is the poster when the line says so, else the scoreboard", () => {
    expect(tileLook("opponents", "poster")).toBe("poster");
    expect(tileLook("opponents", "scoreboard")).toBe("scoreboard");
    expect(tileLook("venues", "Poster")).toBe("scoreboard");
  });
});

describe("tocOn", () => {
  const rule = { phone: 3, computer: 5 };

  it("shows the list on each device from its own number of titles", () => {
    expect(tocOn("opponent", 2, rule)).toEqual({ phone: false, computer: false });
    expect(tocOn("opponent", 3, rule)).toEqual({ phone: true, computer: false });
    expect(tocOn("opponent", 5, rule)).toEqual({ phone: true, computer: true });
  });

  it("shows it on a computer alone when that number is the lower", () => {
    const wide = { phone: 5, computer: 3 };
    expect(tocOn("season", 4, wide)).toEqual({ phone: false, computer: true });
  });

  it("shows none when the kind is off, however many", () => {
    expect(tocOn("songs", 9, "off")).toEqual({ phone: false, computer: false });
  });
});

describe("hasToc", () => {
  it("is false for a kind that cannot have one", () => {
    expect(hasToc("game")).toBe(false);
  });
});
