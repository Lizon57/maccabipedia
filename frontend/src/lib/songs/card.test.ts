import { describe, expect, it } from "vitest";
import type { Words } from "@/lib/tile";
import { songTile } from "./card";
import { row } from "./songs.fixtures";

const text = (words: Words) =>
  words.map((part) => (typeof part === "string" ? part : part.ltr)).join("");

describe("songTile (T54)", () => {
  it("has the organisation as its only badge, and the kind with the season", () => {
    const tile = songTile(row({ organisation: "ארגון", season: "2020/21", kind: "player" }), null);
    expect(tile).toMatchObject({ badges: ["ארגון"], numbers: [], fact: null, picture: null });
    expect(tile.href).toMatch(/^\/songs\/\d+$/);
    expect(text(tile.line)).toBe("שיר שחקן · 2020/21");
    expect(tile.line).toContainEqual({ ltr: "2020/21" });
  });

  it("leaves out an unknown season and organisation", () => {
    const tile = songTile(row({ sport: "volleyball" }), "a.jpg");
    expect(tile).toMatchObject({ badges: [], line: ["שיר יציע"], picture: "a.jpg" });
  });

  it("drops what a filtered list repeats, the season in the line too", () => {
    const song = row({ organisation: "ארגון", season: "2020/21" });
    const tile = songTile(song, null, { season: true, organisation: true });
    expect(tile).toMatchObject({ badges: [], line: ["שיר יציע"] });
  });

  it("says the premiere game in the line's place, with its score when there is one", () => {
    const premiere = (score: { maccabi: number; opponent: number } | null) =>
      songTile(row({ season: "2020/21", premiere_game: { opponent: "בני סכנין", score } }), null)
        .line;
    expect(text(premiere({ maccabi: 2, opponent: 1 }))).toBe("בכורה מול בני סכנין, 2:1");
    expect(text(premiere(null))).toBe("בכורה מול בני סכנין");
  });
});
