import { describe, expect, it, vi } from "vitest";
import type { Achievement, GameSummary, SeasonGames } from "../api/types";
import { links } from "../routes";
import { seasonGamesModel } from "./games";

const LEAGUE = { id: 1, name: "ליגה לאומית", official: true };
const CUP = { id: 2, name: "גביע המדינה", official: true };
const TOTO = { id: 3, name: "גביע הטוטו", official: true };
const FRIENDLY = { id: 9, name: "ידידות", official: false };

let nextId = 100;
function game(over: Partial<GameSummary> = {}): GameSummary {
  nextId += 1;
  return {
    id: nextId,
    played_on: "1977-05-28",
    kickoff: null,
    competition: LEAGUE,
    fixture: null,
    opponent: { id: 7, name: "הפועל עכו" },
    home_away: "home",
    venue: { id: 3, name: "אצטדיון רמת גן" },
    score: { maccabi: 2, opponent: 1 },
    result: "win",
    awarded: null,
    penalties: null,
    ...over,
  };
}

function entry(competition: Achievement["competition"]): Achievement {
  return { competition, stage: null, title: null };
}

function season(games: GameSummary[], shelf: Achievement[] = []): SeasonGames {
  return {
    sport: "football",
    season: { id: 1, label: "1976/77", slug: "1976-77", start_year: 1976 },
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
    achievements: shelf,
    games,
    squad: { coaches: [], staff: [], players: [], lineups_partial: false },
  };
}

describe("seasonGamesModel", () => {
  it("lists official games only", () => {
    const groups = seasonGamesModel(season([game(), game({ competition: FRIENDLY })]));
    expect(groups.map((g) => g.name)).toEqual(["ליגה לאומית"]);
    expect(groups.flatMap((g) => g.games)).toHaveLength(1);
  });

  it("is empty when every game is unofficial", () => {
    expect(seasonGamesModel(season([game({ competition: FRIENDLY })]))).toEqual([]);
  });

  it("orders groups by the shelf, then the other official ones by their first game", () => {
    const games = [
      game({ competition: TOTO, played_on: "1976-08-01" }),
      game({ competition: LEAGUE, played_on: "1976-09-18" }),
      game({ competition: CUP, played_on: "1977-02-01" }),
      game({ competition: { id: 5, name: "גביע חדש", official: true }, played_on: "1976-07-01" }),
    ];
    const groups = seasonGamesModel(season(games, [entry(LEAGUE), entry(CUP)]));
    expect(groups.map((g) => g.name)).toEqual([
      "ליגה לאומית",
      "גביע המדינה",
      "גביע חדש", // first game 1976-07-01
      "גביע הטוטו",
    ]);
  });

  it("gives no group to a shelf competition with no games", () => {
    const groups = seasonGamesModel(season([game()], [entry(CUP), entry(LEAGUE)]));
    expect(groups.map((g) => g.name)).toEqual(["ליגה לאומית"]);
  });

  it("puts the name and the count in the heading", () => {
    const one = seasonGamesModel(season([game()]))[0];
    expect(one?.heading).toBe("ליגה לאומית · משחק אחד");
    const many = seasonGamesModel(season([game(), game(), game()]))[0];
    expect(many?.heading).toBe("ליגה לאומית · 3 משחקים");
    expect(many?.count).toBe(3);
  });

  it("sorts games by date, then id, inside a group", () => {
    const late = game({ played_on: "1977-05-28" });
    const early = game({ played_on: "1976-09-18" });
    const rows = seasonGamesModel(season([late, early]))[0]?.games ?? [];
    expect(rows.map((r) => r.id)).toEqual([early.id, late.id]);
  });

  it("writes a win row: date, stage, home / away, venue, link and accessible name", () => {
    const g = game({ fixture: "מחזור 1", played_on: "1977-05-28" });
    const row = seasonGamesModel(season([g]))[0]?.games[0];
    expect(row).toMatchObject({
      href: `/football/games/${g.id}`,
      date: "28.05.1977",
      fixture: "מחזור 1",
      opponent: "הפועל עכו",
      homeAway: "בית",
      resultText: "ניצחון",
      win: true,
      venue: "אצטדיון רמת גן",
      accessibleName: "הפועל עכו, 28.05.1977, 2:1 ניצחון",
    });
  });

  it("an unknown home / away is null, and it stays out of the accessible name", () => {
    const row = seasonGamesModel(season([game({ home_away: null })]))[0]?.games[0];
    expect(row?.homeAway).toBeNull();
    expect(row?.accessibleName).not.toContain("null");
  });

  it("keeps an empty stage and a missing venue as null", () => {
    const row = seasonGamesModel(season([game({ venue: null, fixture: null })]))[0]?.games[0];
    expect(row?.fixture).toBeNull();
    expect(row?.venue).toBeNull();
  });

  it("an awarded win is a win with the technical word", () => {
    const row = seasonGamesModel(
      season([game({ awarded: "win", score: { maccabi: 3, opponent: 0 } })]),
    )[0]?.games[0];
    expect(row?.win).toBe(true);
    expect(row?.resultText).toBe("ניצחון טכני");
    expect(row?.accessibleName).toContain("3:0 ניצחון טכני");
  });

  it("penalties: a won shoot-out is a win, a lost one is not", () => {
    const [won, lost] =
      seasonGamesModel(
        season([
          game({ result: "win", penalties: "won", score: { maccabi: 1, opponent: 1 } }),
          game({ result: "loss", penalties: "lost", score: { maccabi: 1, opponent: 1 } }),
        ]),
      )[0]?.games ?? [];
    expect([won?.resultText, won?.win]).toEqual(["ניצחון בפנדלים", true]);
    expect([lost?.resultText, lost?.win]).toEqual(["הפסד בפנדלים", false]);
  });

  it("a draw and a loss are not wins", () => {
    const rows =
      seasonGamesModel(
        season([
          game({ result: "draw", score: { maccabi: 1, opponent: 1 } }),
          game({ result: "loss", score: { maccabi: 0, opponent: 1 } }),
        ]),
      )[0]?.games ?? [];
    expect(rows.map((r) => [r.resultText, r.win])).toEqual([
      ["תיקו", false],
      ["הפסד", false],
    ]);
  });

  it("a game with no score has no score and says so in words", () => {
    const row = seasonGamesModel(season([game({ score: null, result: null })]))[0]?.games[0];
    expect(row?.score).toBeNull();
    expect(row?.win).toBe(false);
    expect(row?.resultText).toBe("תוצאה לא ידועה");
    expect(row?.accessibleName).toBe("הפועל עכו, 28.05.1977, תוצאה לא ידועה");
  });

  it("has a null href when the game page is not built", () => {
    const spy = vi.spyOn(links, "game").mockReturnValue(null);
    const row = seasonGamesModel(season([game()]))[0]?.games[0];
    spy.mockRestore();
    expect(row?.href).toBeNull();
    expect(row?.resultText).toBe("ניצחון");
    expect(row?.accessibleName).toContain("2:1 ניצחון");
  });
});
