import { describe, expect, it } from "vitest";
import type { GameSearch } from "../api/types";
import { parseGamesAddress } from "./filters";
import { gamesSearchModel } from "./model";

const game = (id: number, result: "win" | "loss"): GameSearch["games"][number] => ({
  id,
  played_on: "1999-03-13",
  kickoff: null,
  competition: { id: 17, name: "ליגת העל", kind: "league", official: true },
  fixture: "מחזור 3",
  opponent: { id: 595, name: "הפועל תל אביב" },
  home_away: "home",
  venue: null,
  score: result === "win" ? { maccabi: 2, opponent: 0 } : { maccabi: 0, opponent: 2 },
  result,
  awarded: null,
  penalties: null,
  title: null,
  season: { id: 1, label: "1998/99", slug: "1998-99", start_year: 1998 },
  competition_group_id: 17,
  venue_page_id: null,
});

function answer(change: Partial<GameSearch>): GameSearch {
  return {
    chosen: { opponent: null, competition: null, season: null, venue: null, coach: null },
    total: 0,
    record: {
      games: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      no_result: 0,
      scored: 0,
      conceded: 0,
      clean_sheets: 0,
    },
    first: null,
    last: null,
    biggest_win: null,
    games: [],
    choices: { kind: [], stage: [], place: [], result: [], decade: [], margin: [] },
    ...change,
  } as GameSearch;
}

describe("gamesSearchModel", () => {
  it("draws the record, the three games and the next press", () => {
    const games = [game(2, "win"), game(1, "loss")];
    const model = gamesSearchModel(
      parseGamesAddress({ opponent: "595" }),
      answer({
        total: 1234,
        record: {
          games: 1234,
          wins: 3,
          draws: 1,
          losses: 2,
          no_result: 1228,
          scored: 1500,
          conceded: 12,
          clean_sheets: 0,
        },
        first: games[1],
        last: games[0],
        biggest_win: games[0],
        games,
      }),
    );
    expect(model.record).toMatchObject({
      games: { value: "1,234", label: "משחקים" },
      draws: "1",
      percent: "50%",
      scored: "1,500:12",
      bar: { unknown: 1228 },
    });
    expect(model.facts.map((fact) => [fact.label, fact.score, fact.tone])).toEqual([
      ["הראשון", "0:2", "loss"],
      ["האחרון", "2:0", "win"],
      ["הניצחון הגדול", "2:0", "win"],
    ]);
    expect(model.facts[0]?.href).toBe("/football/games/1");
    expect(model.cards).toHaveLength(2);
    expect(model.more).toEqual({
      href: "/games?opponent=595&show=60",
      focusId: "found-2",
      text: "עוד 30 מתוך 1,232",
    });
    expect(model.full).toBe(false);
    expect(model.clearHref).toBe("/games");
  });

  it("has no more to press at 300, and says to add a condition", () => {
    const model = gamesSearchModel(
      parseGamesAddress({ show: "300" }),
      answer({ total: 301, games: [game(1, "win")] }),
    );
    expect(model.more).toBeNull();
    expect(model.full).toBe(true);
  });

  it("says nothing it does not know with no game, and offers no clearing of nothing", () => {
    const model = gamesSearchModel(parseGamesAddress({ sport: "volleyball" }), answer({}));
    expect(model).toMatchObject({ facts: [], cards: [], more: null, full: false, clearHref: null });
    expect(model.record).toMatchObject({ percent: "–", draws: null });
    expect(model.found).toBe("0 משחקים");
  });
});
