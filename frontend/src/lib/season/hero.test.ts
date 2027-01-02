import { describe, expect, it } from "vitest";
import type { Achievement, GameSummary, SeasonGames, SeasonRecord, Sport } from "../api/types";
import { seasonHeroModel } from "./hero";

const NONE = { previous: null, next: null };

function record(over: Partial<SeasonRecord>): SeasonRecord {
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

function game(played_on: string, official = true): GameSummary {
  return {
    id: 1,
    played_on,
    kickoff: null,
    competition: { id: 1, name: "ליגה", official, kind: "league" },
    fixture: null,
    opponent: { id: 2, name: "הפועל" },
    home_away: "home",
    venue: null,
    score: null,
    result: null,
    awarded: null,
    penalties: null,
    title: null,
  };
}

function entry(name: string, stage: string | null, title: Achievement["title"] = null) {
  return {
    competition: { id: 1, name, official: true, kind: "league" },
    edition: null,
    stage,
    title,
  } satisfies Achievement;
}

function season(
  sport: Sport,
  label: string,
  rec: SeasonRecord,
  achievements: Achievement[],
  games: GameSummary[] = [game("1976-09-18"), game("1977-06-01")],
): SeasonGames {
  return {
    sport,
    season: { id: 1, label, slug: label.replace("/", "-"), start_year: 1976 },
    record: rec,
    achievements,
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

const facts = (m: ReturnType<typeof seasonHeroModel>) => m.facts?.map((f) => [f.label, f.value]);

describe("football 1976/77: two titles", () => {
  const m = seasonHeroModel(
    season(
      "football",
      "1976/77",
      record({
        games: 35,
        wins: 21,
        draws: 10,
        losses: 4,
        scored: 60,
        conceded: 27,
        clean_sheets: 15,
      }),
      [entry("ליגה לאומית", null, "championship"), entry("גביע המדינה", null, "trophy")],
    ),
    { previous: null, next: { id: 9, label: "1993/94", slug: "1993-94", start_year: 1993 } },
  );
  it("has the titles, the span and the count", () => {
    expect(m.h1).toBe("עונת 1976/77");
    expect(m.h1Sport).toBe(" · כדורגל");
    expect(m.pageTitle).toBe("עונת 1976/77 · כדורגל");
    expect(m.span).toBe("ספטמבר 1976 – יוני 1977");
    expect(m.gamesCount).toBe("35 משחקים רשמיים");
    expect(m.current).toBe(false);
    expect(m.titles).toEqual({ count: 2, word: "תארים" });
  });
  it("shows אליפות for the league and זכייה for the cup", () => {
    expect(m.shelf.map(({ key: _key, ...card }) => card)).toEqual([
      { name: "ליגה לאומית", text: "אליפות", won: true, href: null },
      { name: "גביע המדינה", text: "זכייה", won: true, href: null },
    ]);
  });
  it("has the five football facts", () => {
    expect(facts(m)).toEqual([
      ["ניצחונות", "21 (60%)"],
      ["תיקו", "10"],
      ["הפסדים", "4"],
      ["שערים", "60:27"],
      ["רשתות נקיות", "15"],
    ]);
  });
  it("opens the season's draws in the search", () => {
    expect(m.facts?.[1]?.href).toBe("/games?season=1976-77&result=draw#results");
  });
  it("has the season links and a two-item breadcrumb, the seasons of its decade", () => {
    expect(m.previous).toBeNull();
    expect(m.next?.slug).toBe("1993-94");
    expect(m.breadcrumb).toEqual([
      { key: "sport", label: "כדורגל", href: null },
      { key: "seasons", label: "כל העונות", href: "/seasons?decade=1970" },
    ]);
  });
});

describe("football 2021/22: no title", () => {
  const m = seasonHeroModel(
    season(
      "football",
      "2021/22",
      record({
        games: 57,
        wins: 31,
        draws: 14,
        losses: 12,
        scored: 100,
        conceded: 54,
        clean_sheets: 18,
      }),
      [entry("ליגת העל", "מקום 3"), entry("גביע המדינה", "שמינית גמר")],
    ),
    NONE,
  );
  it("has no titles box and outlined cards", () => {
    expect(m.titles).toBeNull();
    expect(m.gamesCount).toBe("57 משחקים רשמיים");
    expect(m.shelf.map(({ key: _key, ...card }) => card)).toEqual([
      { name: "ליגת העל", text: "מקום 3", won: false, href: null },
      { name: "גביע המדינה", text: "שמינית גמר", won: false, href: null },
    ]);
  });
  it("has the football facts", () => {
    expect(facts(m)).toEqual([
      ["ניצחונות", "31 (54%)"],
      ["תיקו", "14"],
      ["הפסדים", "12"],
      ["שערים", "100:54"],
      ["רשתות נקיות", "18"],
    ]);
  });
});

describe("football 1993/94: one title", () => {
  const m = seasonHeroModel(
    season("football", "1993/94", record({ games: 55, wins: 36, draws: 9, losses: 10 }), [
      entry("ליגה לאומית", "מקום 2"),
      entry("גביע המדינה", null, "trophy"),
      entry("גביע הטוטו", "חצי גמר"),
      entry("גביע האינטרטוטו", "שלב הבתים - מקום 5"),
    ]),
    NONE,
  );
  it("counts one title, in the singular", () => {
    expect(m.titles).toEqual({ count: 1, word: "תואר" });
    expect(m.shelf.map((c) => c.won)).toEqual([false, true, false, false]);
    expect(m.shelf[1]?.text).toBe("זכייה");
  });
});

describe("basketball 1976/77", () => {
  const m = seasonHeroModel(
    season(
      "basketball",
      "1976/77",
      record({ games: 42, wins: 35, losses: 7, scored: 3988, conceded: 3213 }),
      [
        entry("הליגה הלאומית", null, "championship"),
        entry("גביע המדינה", null, "trophy"),
        entry("גביע אירופה לאלופות", null, "trophy"),
      ],
    ),
    NONE,
  );
  it("has three titles and the per-game facts", () => {
    expect(m.titles).toEqual({ count: 3, word: "תארים" });
    expect(facts(m)).toEqual([
      ["ניצחונות", "35 (83%)"],
      ["הפסדים", "7"],
      ["נקודות למשחק", "95.0:76.5"],
      ["הפרש למשחק", "+18.5"],
    ]);
  });
});

describe("volleyball 2022/23", () => {
  const m = seasonHeroModel(
    season(
      "volleyball",
      "2022/23",
      record({ games: 48, wins: 43, losses: 5, scored: 133, conceded: 36 }),
      [
        entry("ליגת העל", null, "championship"),
        entry("גביע המדינה", null, "trophy"),
        entry("גביע אטקין", null, "trophy"),
        entry("גביע האתגר", "גמר"),
      ],
    ),
    NONE,
  );
  it("has the set facts", () => {
    expect(facts(m)).toEqual([
      ["ניצחונות", "43 (90%)"],
      ["הפסדים", "5"],
      ["מערכות", "133:36"],
      ["יחס מערכות", "3.69"],
    ]);
  });
  it("has the shelf and three titles", () => {
    expect(m.titles).toEqual({ count: 3, word: "תארים" });
    expect(m.shelf.map((c) => [c.name, c.text, c.won])).toEqual([
      ["ליגת העל", "אליפות", true],
      ["גביע המדינה", "זכייה", true],
      ["גביע אטקין", "זכייה", true],
      ["גביע האתגר", "גמר", false],
    ]);
  });
});

describe("basketball per-game figures", () => {
  const bball = (rec: Partial<SeasonRecord>) =>
    seasonHeroModel(season("basketball", "1980/81", record(rec), []), NONE).facts;

  it("average over the games with a score only", () => {
    const f = bball({ games: 2, wins: 1, no_result: 1, scored: 80, conceded: 70 });
    expect(f?.[0]?.value).toBe("1 (50%)"); // the win percent stays over all official games
    expect(f?.[2]?.value).toBe("80.0:70.0");
    expect(f?.[3]?.value).toBe("+10.0");
  });
  it("shows a dash when no official game has a score", () => {
    const f = bball({ games: 2, no_result: 2 });
    expect(f?.[2]?.value).toBe("–");
    expect(f?.[3]?.value).toBe("–");
  });
});

describe("edge cases", () => {
  it("shows a negative difference with a real minus", () => {
    const m = seasonHeroModel(
      season(
        "basketball",
        "1980/81",
        record({ games: 2, wins: 0, losses: 2, scored: 150, conceded: 156 }),
        [],
      ),
      NONE,
    );
    expect(m.facts?.[3]).toEqual({ label: "הפרש למשחק", value: "\u22123.0" });
  });
  it("shows a dash for a ratio with no sets conceded", () => {
    const m = seasonHeroModel(
      season("volleyball", "2000/01", record({ games: 3, wins: 3, scored: 9, conceded: 0 }), []),
      NONE,
    );
    expect(m.facts?.[3]).toEqual({ label: "יחס מערכות", value: "–" });
  });
  it("shows an unknown stage as null text", () => {
    const m = seasonHeroModel(
      season("football", "2026/27", record({ games: 1 }), [entry("גביע המדינה", null)]),
      NONE,
    );
    expect(m.shelf.map(({ key: _key, ...card }) => card)).toEqual([
      { name: "גביע המדינה", text: null, won: false, href: null },
    ]);
  });
  it("has no facts and the span of all games when no game is official", () => {
    const m = seasonHeroModel(
      season(
        "football",
        "1937",
        record({}),
        [],
        [game("1937-03-05", false), game("1937-11-20", false)],
      ),
      NONE,
    );
    expect(m.facts).toBeNull();
    expect(m.gamesCount).toBe("אין משחקים רשמיים");
    expect(m.span).toBe("מרץ – נובמבר 1937");
  });
  it("leaves an unofficial game out of the span", () => {
    const m = seasonHeroModel(
      season(
        "football",
        "1976/77",
        record({ games: 1 }),
        [],
        [game("1976-05-01", false), game("1976-09-18"), game("1977-06-01")],
      ),
      NONE,
    );
    expect(m.span).toBe("ספטמבר 1976 – יוני 1977");
  });
  it("has no count, span or facts for a season with no game at all, but keeps its shelf", () => {
    const m = seasonHeroModel(
      season("football", "1937/38", record({}), [entry("ליגה", null, "championship")], []),
      NONE,
    );
    expect(m.gamesCount).toBeNull();
    expect(m.span).toBeNull();
    expect(m.facts).toBeNull();
    expect(m.titles).toEqual({ count: 1, word: "תואר" });
    expect(m.shelf).toHaveLength(1);
  });
  it("has no span for a season with no games, and a single official game", () => {
    expect(seasonHeroModel(season("football", "1937", record({}), [], []), NONE).span).toBeNull();
    const one = seasonHeroModel(
      season("football", "1937", record({ games: 1 }), [], [game("1937-05-02")]),
      NONE,
    );
    expect(one.span).toBe("מאי 1937");
    expect(one.gamesCount).toBe("משחק רשמי אחד");
  });
});

describe("T32: promotion and a cup of two editions", () => {
  it("says עליית ליגה on a second-tier win and names the edition of a repeated cup", () => {
    const cup = (edition: string, stage: string | null, title: Achievement["title"]) => ({
      ...entry("גביע המדינה", stage, title),
      edition,
    });
    const m = seasonHeroModel(
      season("football", "1966/68", record({ games: 0 }), [
        entry("ליגה ב", null, "promotion"),
        cup("1966/67", null, "trophy"),
        cup("1967/68", "גמר", null),
      ]),
      { previous: null, next: null },
    );
    expect(m.shelf.map((c) => [c.name, c.text])).toEqual([
      ["ליגה ב", "עליית ליגה"],
      ["גביע המדינה 1966/67", "זכייה"],
      ["גביע המדינה 1967/68", "גמר"],
    ]);
    // the two cups are the same competition: the keys differ by place
    expect(new Set(m.shelf.map((c) => c.key)).size).toBe(3);
  });
});

describe("the wiki's star after a stage", () => {
  it("is not shown on the box", () => {
    const m = seasonHeroModel(
      season("basketball", "2024/25", record({}), [entry("ליגת העל", "גמר*")]),
      NONE,
    );
    expect(m.shelf[0]?.text).toBe("גמר");
  });
});

describe("a box opens its tab of the games", () => {
  const competition = (kind: "league" | "cup" | "international", id: number) => ({
    id,
    name: kind,
    official: true,
    kind,
  });
  const of = (kind: "league" | "cup" | "international", id: number) => ({
    ...entry(kind, null),
    competition: competition(kind, id),
  });
  const played = (kind: "league" | "cup", id: number) => ({
    ...game("1976-09-18"),
    competition: competition(kind, id),
  });
  const hrefs = (games: GameSummary[]) =>
    seasonHeroModel(
      season(
        "football",
        "1976/77",
        record({}),
        [of("league", 1), of("cup", 2), of("international", 3)],
        games,
      ),
      NONE,
    ).shelf.map((card) => card.href);

  it("by its kind, and stays plain with no games of the kind", () => {
    expect(hrefs([played("league", 1), played("cup", 2)])).toEqual([
      "#games-league",
      "#games-cup",
      null,
    ]);
  });
  it("stays plain when the games have no tabs", () => {
    expect(hrefs([played("league", 1)])).toEqual([null, null, null]);
  });
});
