// Hand-made player pages for the tests, and for a scratch API when the page is tried in a browser.
// Type imports only, so Node can run this file as it is. The numbers are small and worked out by
// hand in the comments of the tests; none is a real player's.
import type { CareerTotals, PlayerPage, PlayerPeriod, PlayerSeason } from "../api/types";

type Over<T> = Partial<T>;

export function totals(over: Over<CareerTotals> = {}): CareerTotals {
  return {
    games: 10,
    // Unless the case says otherwise, he has the main number in every game.
    scored_games: over.games ?? 10,
    wins: 6,
    draws: 2,
    losses: 2,
    scored: 4,
    football: {
      starts: 8,
      penalties: 1,
      assists: 2,
      yellow: 1,
      red: 0,
      assist_games: over.games ?? 10,
      card_games: over.games ?? 10,
      clean_sheets: 0,
    },
    basketball: null,
    volleyball: null,
    ...over,
  };
}

const league = { id: 1, name: "ליגת העל", official: true, kind: "league" as const };
const cup = { id: 2, name: "גביע המדינה", official: true, kind: "cup" as const };
const europe = { id: 3, name: "הליגה האירופית", official: true, kind: "international" as const };

let seasonId = 100;
export function season(label: string, over: Over<PlayerSeason> = {}): PlayerSeason {
  const start = Number(label.slice(0, 4));
  return {
    season: { id: seasonId++, label, slug: `${start}-${label.slice(5)}`, start_year: start },
    captain: false,
    titles: 0,
    total: totals({ games: 10 }),
    competitions: [
      { competition: league, total: totals({ games: 6, wins: 4, draws: 1, losses: 1, scored: 3 }) },
      { competition: cup, total: totals({ games: 4, wins: 2, draws: 1, losses: 1, scored: 1 }) },
    ],
    ...over,
  };
}

export function period(over: Over<PlayerPeriod> & { seasons: PlayerSeason[] }): PlayerPeriod {
  return {
    first_game: "2013-09-01",
    last_game: "2016-05-20",
    current: false,
    total: totals({ games: 30 }),
    ...over,
  };
}

/** A striker with two periods: 2013-2016, then 2022-2025; 2 league titles and a cup. */
export function striker(over: Over<PlayerPage> = {}): PlayerPage {
  const first = period({
    first_game: "2013-01-12",
    last_game: "2016-05-20",
    total: totals({ games: 169, wins: 100, draws: 40, losses: 29, scored: 51 }),
    seasons: [
      season("2013/14", { total: totals({ games: 50, scored: 20 }) }),
      season("2015/16", { total: totals({ games: 56, scored: 13 }), captain: true }),
    ],
  });
  const second = period({
    first_game: "2022-08-06",
    last_game: "2025-05-24",
    total: totals({ games: 140, wins: 95, draws: 30, losses: 15, scored: 80 }),
    seasons: [
      season("2022/23", { total: totals({ games: 41, scored: 26 }) }),
      season("2023/24", { total: totals({ games: 55, scored: 39 }), titles: 2 }),
      season("2024/25", {
        total: totals({ games: 44, scored: 15 }),
        captain: true,
        titles: 3,
        competitions: [
          { competition: league, total: totals({ games: 33, scored: 12 }) },
          { competition: cup, total: totals({ games: 2, scored: 0 }) },
          { competition: europe, total: totals({ games: 9, scored: 3 }) },
        ],
      }),
    ],
  });
  return {
    sport: "football",
    person: { id: 7, name: "שחקן לדוגמה", placeholder: false, has_page: true },
    foreign_name: "Example Player",
    position: "attacker",
    as_coach: null,
    library: [],
    birth_date: "1987-07-25",
    death_date: null,
    birth_city: "ראשון לציון",
    birth_country: "ישראל",
    height_cm: 180,
    foot: "right",
    numbers: [7, 9],
    captain: true,
    home_player: true,
    naturalized: false,
    foreign: false,
    total: totals({ games: 309, wins: 195, draws: 70, losses: 44, scored: 207 }),
    periods: [first, second],
    titles: [
      { title: "championship", name: "אליפות", seasons: ["2013/14", "2015/16", "2023/24"] },
      { title: "trophy", name: "גביע המדינה", seasons: ["2014/15"] },
    ],
    kinds: [
      {
        kind: "league",
        total: totals({ games: 250, scored: 180 }),
        competitions: [{ competition: league, total: totals({ games: 250, scored: 180 }) }],
      },
      {
        kind: "cup",
        total: totals({ games: 40, scored: 20 }),
        competitions: [{ competition: cup, total: totals({ games: 40, scored: 20 }) }],
      },
      {
        kind: "international",
        total: totals({ games: 19, scored: 7 }),
        competitions: [{ competition: europe, total: totals({ games: 19, scored: 7 }) }],
      },
    ],
    opponents: [
      { opponent: { id: 20, name: "הפועל תל אביב" }, total: totals({ games: 21, scored: 9 }) },
      { opponent: { id: 21, name: "בית״ר ירושלים" }, total: totals({ games: 18, scored: 8 }) },
    ],
    opponent_count: 41,
    song: null,
    album: { stickers: 0, photos: 0 },
    moments: [],
    ...over,
  };
}

/** A goalkeeper of one season, never a captain, no titles. */
export function goalkeeper(): PlayerPage {
  const own = totals({
    games: 20,
    wins: 12,
    draws: 5,
    losses: 3,
    scored: 0,
    football: {
      starts: 20,
      penalties: 0,
      assists: 1,
      yellow: 2,
      red: 0,
      assist_games: 20,
      card_games: 20,
      clean_sheets: 9,
    },
  });
  return striker({
    person: { id: 8, name: "שוער לדוגמה", placeholder: false, has_page: true },
    foreign_name: null,
    position: "goalkeeper",
    captain: false,
    home_player: false,
    numbers: [1],
    total: own,
    periods: [
      period({
        first_game: "2020-08-01",
        last_game: "2021-05-20",
        current: true,
        total: own,
        seasons: [season("2020/21", { total: own })],
      }),
    ],
    titles: [],
    kinds: [{ kind: "league", total: own, competitions: [] }],
    opponents: [],
    opponent_count: 0,
  });
}

const basketballTotals = (over: Over<CareerTotals> = {}): CareerTotals =>
  totals({
    draws: 0,
    football: null,
    basketball: {
      two_made: 40,
      two_att: 80,
      three_made: 10,
      three_att: 30,
      ft_made: 20,
      ft_att: 25,
      rebounds: 30,
      assists: 15,
      steals: 5,
      partial: false,
    },
    ...over,
  });

/** A guard whose points are known in 9 of 10 games and whose shots are known in 8 of them. */
export function guard(): PlayerPage {
  const row = basketballTotals({ games: 10, wins: 7, losses: 3, scored: 90, scored_games: 9 });
  const partial = row.basketball === null ? null : { ...row.basketball, partial: true };
  const all = { ...row, basketball: partial };
  return striker({
    sport: "basketball",
    person: { id: 9, name: "גארד לדוגמה", placeholder: false, has_page: true },
    foreign_name: "Guard Example",
    position: "guard",
    foot: null,
    height_cm: 191,
    birth_date: "1909",
    numbers: [0],
    total: all,
    periods: [
      period({
        first_game: "2011-10-01",
        last_game: "2012-05-01",
        total: all,
        seasons: [
          season("2011/12", {
            total: all,
            competitions: [{ competition: league, total: all }],
          }),
        ],
      }),
    ],
    titles: [],
    kinds: [{ kind: "league", total: all, competitions: [{ competition: league, total: all }] }],
    opponents: [{ opponent: { id: 30, name: "מכבי חיפה" }, total: all }],
    opponent_count: 1,
  });
}

/** A volleyball player whose points are unknown in 2 of 12 games; 3 periods; still at Maccabi. */
export function hitter(): PlayerPage {
  const volley = (best: number | null, ten: number | null) => ({ best, ten_plus: ten });
  const row = (games: number, scored: number | null, scoredGames: number) =>
    totals({
      games,
      wins: games - 3,
      draws: 0,
      losses: 3,
      scored,
      scored_games: scoredGames,
      football: null,
      volleyball: volley(scored === null ? null : 15, scored === null ? null : 4),
    });
  const mk = (first: string, last: string, label: string, current = false) =>
    period({
      first_game: first,
      last_game: last,
      current,
      total: row(12, 100, 10),
      seasons: [season(label, { total: row(12, 100, 10) })],
    });
  return striker({
    sport: "volleyball",
    person: { id: 10, name: "מכה לדוגמה", placeholder: false, has_page: true },
    position: "outside_hitter",
    foot: null,
    numbers: [17, 18],
    total: row(36, 300, 30),
    periods: [
      mk("2004-10-01", "2005-04-01", "2004/05"),
      mk("2012-10-01", "2013-04-01", "2012/13"),
      mk("2019-10-01", "2020-04-01", "2019/20", true),
    ],
    titles: [{ title: "trophy", name: "גביע אטקין", seasons: ["2019/20"] }],
    kinds: [{ kind: "other", total: row(36, 300, 30), competitions: [] }],
    opponents: [],
    opponent_count: 0,
  });
}
