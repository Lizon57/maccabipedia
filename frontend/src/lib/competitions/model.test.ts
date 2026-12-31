import { describe, expect, it } from "vitest";
import type { CompetitionList, CompetitionRow, Sport } from "../api/types";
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
  const model = competitionsModel("football", LISTS);

  it("splits the branch's cards into local and international, each with its page", () => {
    expect(model.groups.map((group) => [group.title, group.note])).toEqual([
      ["מפעלים מקומיים", "מפעל אחד"],
      ["מפעלים בינלאומיים", "2 מפעלים"],
    ]);
    expect(model.groups.flatMap((group) => group.cards.map((card) => card.href))).toEqual([
      "/football/competitions/17",
      "/football/competitions/11",
      "/football/competitions/16",
    ]);
  });

  it("leaves out an empty group", () => {
    expect(competitionsModel("basketball", LISTS).groups.map((group) => group.id)).toEqual([
      "local",
    ]);
    expect(competitionsModel("volleyball", LISTS).groups).toEqual([]);
  });

  it("says the seasons, the years and the titles of a card", () => {
    const [league] = model.groups[0]?.cards ?? [];
    expect(league).toMatchObject({
      place: "91 עונות",
      years: { text: "1931/32–1999/00", ltr: true },
      honours: { cup: "plate", won: "26 זכיות", rest: "14 סגנויות" },
    });
    const [plain, second] = model.groups[1]?.cards ?? [];
    expect(plain?.honours).toBeUndefined();
    expect(plain?.years.text).toBe("1947/48");
    expect(second?.honours).toEqual({ cup: null, won: null, rest: "סגנות אחת" });
    expect(model.cups).toEqual(["plate"]);
  });

  it("has a slide a branch with competitions, the open one first", () => {
    expect(model.slides.map((slide) => [slide.title, slide.text])).toEqual([
      ["3 מפעלים בכדורגל", "הכי הרבה זכינו בליגת העל: 26 אליפויות ב־91 עונות."],
      ["מפעל אחד בכדורסל", "הכי הרבה שיחקנו בסופרקאפ הישראלי: 3 משחקים."],
    ]);
    expect(model.slides[0]?.href).toBe("/competitions#results");
  });
});
