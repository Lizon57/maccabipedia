import { describe, expect, it } from "vitest";
import type { Achievement, CompetitionRef, GameSummary, SeasonGames } from "../api/types";
import { gamesCount, seasonGamesModel } from "./games";

const LEAGUE: CompetitionRef = { id: 1, name: "ליגה לאומית", official: true, kind: "league" };
const CUP: CompetitionRef = { id: 2, name: "גביע המדינה", official: true, kind: "cup" };
const TOTO: CompetitionRef = { id: 3, name: "גביע הטוטו", official: true, kind: "other" };
const EUROPE: CompetitionRef = {
  id: 4,
  name: "הליגה האירופית",
  official: true,
  kind: "international",
};
const SECOND_CUP: CompetitionRef = { id: 5, name: "גביע חדש", official: true, kind: "cup" };
const FRIENDLY: CompetitionRef = { id: 9, name: "ידידות", official: false, kind: "other" };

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
    venue: null,
    score: { maccabi: 2, opponent: 1 },
    result: "win",
    awarded: null,
    penalties: null,
    title: null,
    ...over,
  };
}

function entry(competition: CompetitionRef): Achievement {
  return { competition, edition: null, stage: null, title: null };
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
    competition_pages: {},
    squad: { coaches: [], staff: [], players: [], scorers_ranked: true, lineups_partial: false },
    leaders: null,
    numbers: null,
    tables: [],
    collectibles: { poster: 0, ticket: 0, program: 0, scarf: 0, season_card: 0 },
    song_count: 0,
    library: [],
    articles: [],
    previous: null,
    next: null,
  };
}

const groupNames = (data: SeasonGames) =>
  seasonGamesModel(data).map((tab) => [tab.kind, tab.groups.map((group) => group.name)]);

describe("seasonGamesModel", () => {
  it("lists official games only", () => {
    const data = season([game(), game({ competition: FRIENDLY })]);
    expect(groupNames(data)).toEqual([["league", ["ליגה לאומית"]]]);
    expect(seasonGamesModel(data)[0]?.groups[0]?.cards).toHaveLength(1);
  });

  it("is empty when every game is unofficial", () => {
    expect(seasonGamesModel(season([game({ competition: FRIENDLY })]))).toEqual([]);
  });

  it("has the tabs in the fixed order, whatever the shelf and the dates say", () => {
    const games = [
      game({ competition: TOTO, played_on: "1976-08-01" }),
      game({ competition: EUROPE, played_on: "1976-08-02" }),
      game({ competition: CUP, played_on: "1976-08-03" }),
      game({ competition: LEAGUE, played_on: "1976-08-04" }),
    ];
    const tabs = seasonGamesModel(season(games, [entry(EUROPE), entry(CUP), entry(LEAGUE)]));
    expect(tabs.map((tab) => [tab.kind, tab.label])).toEqual([
      ["league", "ליגה"],
      ["cup", "גביע"],
      ["international", "בינלאומי"],
      ["other", "יתר המסגרות"],
    ]);
  });

  it("has a tab only for the kinds the season has", () => {
    expect(seasonGamesModel(season([game()])).map((tab) => tab.kind)).toEqual(["league"]);
    const two = seasonGamesModel(season([game({ competition: TOTO }), game({ competition: CUP })]));
    expect(two.map((tab) => tab.kind)).toEqual(["cup", "other"]);
  });

  it("takes the kind the API gives, not the competition's name", () => {
    // Overlapping flags (a European "league") reach the site as one kind: the API decides.
    expect(groupNames(season([game({ competition: EUROPE })]))).toEqual([
      ["international", ["הליגה האירופית"]],
    ]);
  });

  it("orders a tab's groups by the shelf, then the others by their first game", () => {
    const older: CompetitionRef = { id: 6, name: "גביע ישן", official: true, kind: "cup" };
    const games = [
      game({ competition: SECOND_CUP, played_on: "1976-07-01" }),
      game({ competition: older, played_on: "1976-06-01" }),
      game({ competition: CUP, played_on: "1977-02-01" }),
    ];
    expect(groupNames(season(games, [entry(CUP)]))).toEqual([
      ["cup", ["גביע המדינה", "גביע ישן", "גביע חדש"]],
    ]);
  });

  it("gives no group and no tab to a shelf competition with no games", () => {
    const data = season([game()], [entry(CUP), entry(LEAGUE)]);
    expect(groupNames(data)).toEqual([["league", ["ליגה לאומית"]]]);
  });

  it("counts a group's games and sorts its cards by date, then id", () => {
    const late = game({ played_on: "1977-05-28" });
    const early = game({ played_on: "1976-09-18" });
    const sameDay = game({ played_on: "1976-09-18" });
    const group = seasonGamesModel(season([late, sameDay, early]))[0]?.groups[0];
    expect(group).toMatchObject({ competitionId: 1, name: "ליגה לאומית", count: 3 });
    expect(group?.cards.map((c) => c.id)).toEqual([early.id, sameDay.id, late.id]);
  });

  it("gives a competition's heading its page, and none to one with no page (T134)", () => {
    const g = game();
    const groups = (pages: Record<string, number>) =>
      seasonGamesModel({ ...season([g]), competition_pages: pages })[0]?.groups;
    expect(groups({ [g.competition.id]: 77 })?.[0]?.href).toBe("/football/competitions/77");
    expect(groups({})?.[0]?.href).toBeNull();
  });

  it("builds the cards with the season's sport", () => {
    const g = game();
    const data: SeasonGames = { ...season([g]), sport: "volleyball" };
    expect(seasonGamesModel(data)[0]?.groups[0]?.cards[0]?.href).toBe(`/volleyball/games/${g.id}`);
  });
});

describe("gamesCount", () => {
  const seasonOf = (games: GameSummary[]): SeasonGames =>
    ({
      sport: "football",
      games,
      achievements: [],
      competition_pages: {},
    }) as unknown as SeasonGames;
  it("is zero with no official game", () => {
    expect(gamesCount(seasonGamesModel(seasonOf([game({ competition: FRIENDLY })])))).toBe(0);
  });
  it("counts one game", () => {
    expect(gamesCount(seasonGamesModel(seasonOf([game()])))).toBe(1);
  });
  it("sums the games of every tab", () => {
    const games = [game(), game(), game({ competition: CUP }), game({ competition: EUROPE })];
    expect(gamesCount(seasonGamesModel(seasonOf(games)))).toBe(4);
  });
});
