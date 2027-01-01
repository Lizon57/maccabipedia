// A club with two names for the opponent page's tests: the sample's `הפועל יהוד` (tests/sample.py),
// five games under the old name and two under the new. The numbers are the hand count in
// `backend/tests/api/test_opponent.py`.
import type {
  GameSummary,
  Leaders,
  ListedGame,
  OpponentPage,
  OpponentView,
  SeasonRecord,
} from "../api/types";

const LEAGUE = { id: 1, name: "ליגה לאומית", official: true, kind: "league" } as const;
const CUP = { id: 2, name: "גביע המדינה", official: true, kind: "cup" } as const;
const SEASON = { id: 1, label: "1976/77", slug: "1976-77", start_year: 1976 };

export const OLD = "הפועל יהוד";
export const NEW = "יהוד החדשה";

export function record(over: Partial<SeasonRecord> = {}): SeasonRecord {
  return {
    games: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    no_result: 0,
    scored: 0,
    conceded: 0,
    clean_sheets: 0,
    ...over,
  };
}

export function game(over: Partial<ListedGame> & { id: number }): ListedGame {
  return {
    played_on: "1976-10-02",
    kickoff: null,
    competition: LEAGUE,
    fixture: "מחזור 1",
    opponent: { id: 181, name: OLD },
    home_away: "home",
    venue: null,
    score: { maccabi: 1, opponent: 1 },
    result: "draw",
    awarded: null,
    penalties: null,
    title: null,
    season: SEASON,
    competition_group_id: 1,
    venue_page_id: null,
    ...over,
  };
}

export const GAMES: ListedGame[] = [
  game({
    id: 7,
    played_on: "1993-12-25",
    opponent: { id: 181, name: NEW },
    score: { maccabi: 2, opponent: 3 },
    result: "loss",
    venue: { id: 3, name: "בלומפילד" },
  }),
  game({
    id: 6,
    played_on: "1993-09-11",
    home_away: "away",
    score: { maccabi: 1, opponent: 0 },
    result: "win",
  }),
  game({
    id: 5,
    played_on: "1977-02-01",
    competition: CUP,
    competition_group_id: 2,
    venue_page_id: 3,
    opponent: { id: 181, name: NEW },
    home_away: "away",
    score: { maccabi: 2, opponent: 0 },
    result: "win",
  }),
  game({ id: 4, played_on: "1976-12-25", score: { maccabi: 1, opponent: 0 }, result: "win" }),
  game({ id: 3, played_on: "1976-11-13" }),
  game({
    id: 2,
    played_on: "1976-10-09",
    home_away: "away",
    score: { maccabi: 2, opponent: 0 },
    result: "win",
  }),
  game({ id: 1, played_on: "1976-10-02" }),
];

/** A game of `GAMES` as a memory game: the summary, without what only a list's row has. */
export function summary(id: number): GameSummary {
  const found = GAMES.find((each) => each.id === id);
  if (found === undefined) throw new Error(`no game ${id} in the fixture`);
  const { season: _season, competition_group_id: _group, venue_page_id: _page, ...rest } = found;
  return rest;
}

const places = (home: SeasonRecord, away: SeasonRecord) => [
  { place: "home" as const, record: home },
  { place: "away" as const, record: away },
];

/** A block of leaders with one list (appearances) in "all": `people` as [name, appearances]. */
export function leadersOf(games: number, people: [string, number][]): Leaders {
  return {
    people: people.map(([name], index) => ({
      id: 100 + index,
      name,
      placeholder: false,
      has_page: index > 0,
    })),
    kinds: [
      {
        kind: "all",
        games,
        lists: [
          {
            stat: "appearances",
            recorded: games,
            ranked: true,
            count: people.length,
            rows: people.map(([, value], index) => ({ person_id: 100 + index, value })),
          },
        ],
      },
    ],
  };
}

export const ALL_VIEW: OpponentView = {
  name: null,
  record: record({ games: 7, wins: 4, draws: 2, losses: 1, scored: 10, conceded: 5 }),
  competitions: [
    {
      id: 1,
      name: "ליגה לאומית",
      record: record({ games: 6, wins: 3, draws: 2, losses: 1, scored: 8, conceded: 5 }),
    },
    { id: 2, name: "גביע המדינה", record: record({ games: 1, wins: 1, scored: 2 }) },
  ],
  places: places(
    record({ games: 4, wins: 1, draws: 2, losses: 1, scored: 5, conceded: 5 }),
    record({ games: 3, wins: 3, scored: 5 }),
  ),
  memory: {
    biggest_win: summary(5),
    biggest_loss: summary(7),
    first: summary(1),
    last: summary(7),
  },
  leaders: leadersOf(7, [
    ["אבי", 7],
    ["בני", 5],
    ["גדי", 5],
  ]),
};

const NEW_VIEW: OpponentView = {
  name: NEW,
  record: record({ games: 2, wins: 1, losses: 1, scored: 4, conceded: 3 }),
  competitions: [
    { id: 1, name: "ליגה לאומית", record: record({ games: 1, losses: 1, scored: 2, conceded: 3 }) },
    { id: 2, name: "גביע המדינה", record: record({ games: 1, wins: 1, scored: 2 }) },
  ],
  places: places(
    record({ games: 1, losses: 1, scored: 2, conceded: 3 }),
    record({ games: 1, wins: 1, scored: 2 }),
  ),
  memory: null,
  leaders: leadersOf(2, [["דן", 2]]),
};

const OLD_VIEW: OpponentView = {
  name: OLD,
  record: record({ games: 5, wins: 3, draws: 2, scored: 6, conceded: 2 }),
  competitions: [
    {
      id: 1,
      name: "ליגה לאומית",
      record: record({ games: 5, wins: 3, draws: 2, scored: 6, conceded: 2 }),
    },
  ],
  places: places(
    record({ games: 3, draws: 2, wins: 1, scored: 3, conceded: 2 }),
    record({ games: 2, wins: 2, scored: 3 }),
  ),
  memory: null,
  leaders: null,
};

/** The club with both names: five games under the old one, two under the new. */
export function twoNames(over: Partial<OpponentPage> = {}): OpponentPage {
  return {
    sport: "football",
    id: 181,
    name: NEW,
    country: "ישראל",
    collectibles: { poster: 0, ticket: 12, program: 1, scarf: 0, season_card: 0 },
    views: [ALL_VIEW, NEW_VIEW, OLD_VIEW],
    games: GAMES,
    ...over,
  };
}

/** A club of one name and two games, the second with no score. */
export function oneName(): OpponentPage {
  const first = game({ id: 1, opponent: { id: 9, name: "הפועל חיפה" } });
  const second = game({
    id: 2,
    played_on: "1977-01-01",
    opponent: { id: 9, name: "הפועל חיפה" },
    score: null,
    result: null,
    home_away: null,
  });
  return {
    sport: "football",
    id: 9,
    name: "הפועל חיפה",
    country: null,
    collectibles: { poster: 0, ticket: 0, program: 0, scarf: 0, season_card: 0 },
    views: [
      {
        name: null,
        record: record({ games: 2, draws: 1, no_result: 1, scored: 1, conceded: 1 }),
        competitions: [
          {
            id: 1,
            name: "ליגה לאומית",
            record: record({ games: 2, draws: 1, no_result: 1, scored: 1, conceded: 1 }),
          },
        ],
        places: places(record({ games: 1, draws: 1, scored: 1, conceded: 1 }), record()).slice(
          0,
          1,
        ),
        memory: null,
        leaders: null,
      },
    ],
    games: [second, first],
  };
}
