import { describe, expect, it } from "vitest";
import type { CompetitionList, CompetitionRow, Sport } from "../api/types";
import { tileLook } from "../page-features";
import type { TileModel } from "../tile";
import { competitionsModel } from "./model";

const season = (id: number, label: string, start_year: number) => ({
  id,
  label,
  slug: label.replace("/", "-"),
  start_year,
});

function row(id: number, name: string, given: Partial<CompetitionRow> = {}): CompetitionRow {
  return {
    id,
    name,
    cup: "other",
    international: false,
    record: {
      games: 3,
      wins: 2,
      draws: 1,
      losses: 0,
      no_result: 0,
      scored: 5,
      conceded: 1,
      clean_sheets: 2,
    },
    seasons_count: 1,
    won: 0,
    runner_up: 0,
    first_season: season(1, "1947/48", 1947),
    last_season: season(1, "1947/48", 1947),
    last_won: null,
    ...given,
  };
}

const list = (sport: Sport, ...competitions: CompetitionRow[]): CompetitionList => ({
  sport,
  competitions,
});

const LISTS = {
  football: list(
    "football",
    row(17, "ליגת העל", {
      cup: "plate",
      won: 26,
      runner_up: 14,
      seasons_count: 91,
      last_won: season(4, "2024/25", 2024),
      first_season: season(2, "1931/32", 1931),
      last_season: season(3, "1999/00", 1999),
    }),
    row(11, "הליגה האירופית", { international: true }),
    row(16, "גביע האתגר", { international: true, runner_up: 1 }),
  ),
  basketball: list("basketball", row(55, "הסופרקאפ הישראלי")),
  volleyball: list("volleyball"),
};

describe("competitionsModel (T134)", () => {
  const model = competitionsModel("football", LISTS, "scoreboard");

  it("splits the branch's cards into local and international, each with its page", () => {
    expect(model.groups.map((group) => [group.title, group.note])).toEqual([
      ["מפעלים מקומיים", "מפעל אחד"],
      ["מפעלים בינלאומיים", "2 מפעלים"],
    ]);
    expect(model.groups.flatMap((group) => group.tiles.map((tile) => tile.href))).toEqual([
      "/football/competitions/17",
      "/football/competitions/11",
      "/football/competitions/16",
    ]);
  });

  it("leaves out an empty group", () => {
    expect(
      competitionsModel("basketball", LISTS, "scoreboard").groups.map((group) => group.id),
    ).toEqual(["local"]);
    expect(competitionsModel("volleyball", LISTS, "scoreboard").groups).toEqual([]);
  });

  const text = (words: TileModel["line"]) =>
    words.map((part) => (typeof part === "string" ? part : part.ltr)).join("");
  const says = (tile: TileModel | undefined) =>
    tile && {
      line: text(tile.line),
      numbers: tile.numbers.map(({ value, word }) => `${value} ${word}`),
      fact: tile.fact === null ? null : text(tile.fact),
    };

  it("has the titles, the second places and the seasons of a competition won", () => {
    // with no look named, the file's
    expect(competitionsModel("football", LISTS).look).toBe(tileLook("competitions"));
    expect(says(model.groups[0]?.tiles[0])).toEqual({
      line: "1931/32–1999/00",
      numbers: ["26 זכיות", "14 סגנויות", "91 עונות"],
      fact: "הזכייה האחרונה: 2024/25",
    });
    expect(model.cups).toEqual([]);
  });

  it("has the wins and the games of one never won, with its second places", () => {
    const [plain, second] = model.groups[1]?.tiles ?? [];
    expect(says(plain)).toEqual({
      line: "1947/48",
      numbers: ["2 ניצחונות", "3 משחקים"],
      fact: "הופענו בו עונה אחת, בלי זכייה",
    });
    expect(says(second)?.fact).toBe("הופענו בו עונה אחת, בלי זכייה · סגנות אחת");
  });

  it("says one of anything in the singular, and a game with no known result", () => {
    const one = row(1, "ליגה ב", {
      won: 1,
      runner_up: 1,
      last_won: season(1, "1947/48", 1947),
      record: { ...row(1, "").record, no_result: 1 },
    });
    const lists = { ...LISTS, volleyball: list("volleyball", one) };
    const [tile] = competitionsModel("volleyball", lists, "scoreboard").groups[0]?.tiles ?? [];
    expect(says(tile)).toMatchObject({
      line: "1947/48 · משחק אחד בלי תוצאה ידועה",
      numbers: ["1 זכייה", "1 סגנות", "1 עונה"],
    });
  });

  it("draws posters when the look says so, each with its cup", () => {
    const posters = competitionsModel("football", LISTS, "poster");
    const [league] = posters.groups[0]?.tiles ?? [];
    expect(says(league)).toEqual({
      line: "הזכייה האחרונה: 2024/25",
      numbers: ["26 זכיות"],
      fact: null,
    });
    expect(says(posters.groups[1]?.tiles[0])?.numbers).toEqual(["3 משחקים"]);
    expect(league).toMatchObject({ cup: "plate", won: true });
    expect(posters.cups).toEqual(["plate", "other", "other"]);
  });

  it("has a slide a branch with competitions, the open one first", () => {
    expect(model.slides.map((slide) => [slide.title, slide.text])).toEqual([
      ["3 מפעלים בכדורגל", "הכי הרבה זכינו בליגת העל: 26 אליפויות ב־91 עונות."],
      ["מפעל אחד בכדורסל", "הכי הרבה שיחקנו בסופרקאפ הישראלי: 3 משחקים."],
    ]);
    expect(model.slides[0]?.href).toBe("/competitions#results");
  });
});
