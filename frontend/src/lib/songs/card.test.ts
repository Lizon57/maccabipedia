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
    expect(text(tile.line)).toBe("שיר שחקן");
    expect(tile.side).toEqual({ top: null, foot: [{ ltr: "2020/21" }] });
  });

  it("leaves out an unknown season and organisation", () => {
    const tile = songTile(row({ sport: "volleyball" }), "a.jpg");
    expect(tile).toMatchObject({ badges: [], line: ["שיר יציע"], picture: "a.jpg" });
  });

  it("drops what a filtered list repeats, the season too", () => {
    const song = row({ organisation: "ארגון", season: "2020/21" });
    const tile = songTile(song, null, { season: true, organisation: true });
    expect(tile).toMatchObject({ badges: [], line: ["שיר יציע"], side: { foot: null } });
  });

  it("says the premiere game in the line's place, with its score across when there is one", () => {
    const premiere = (score: { maccabi: number; opponent: number } | null) =>
      songTile(
        row({
          season: "2020/21",
          premiere_game: { opponent: "בני סכנין", score, result: "win" },
        }),
        null,
      );
    expect(premiere({ maccabi: 2, opponent: 1 })).toMatchObject({
      line: ["בכורה מול בני סכנין"],
      side: { top: [{ ltr: "2:1" }], foot: null, result: "win" },
    });
    // no score, no letter
    expect(premiere(null).side).toEqual({ top: null, foot: null, result: null });
  });
});
