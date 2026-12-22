import { describe, expect, it } from "vitest";
import type { GameDetail } from "../api/types";
import { gameHeroModel, nameParts } from "./hero";

function game(over: Partial<GameDetail> = {}): GameDetail {
  return {
    id: 1,
    played_on: "1977-06-01",
    kickoff: "17:00",
    competition: { id: 13, name: "גביע המדינה", official: true, kind: "cup" },
    fixture: "גמר",
    opponent: { id: 7, name: 'בית"ר תל אביב' },
    home_away: "neutral",
    venue: { id: 3, name: "אצטדיון רמת גן" },
    score: { maccabi: 1, opponent: 0 },
    result: "win",
    awarded: null,
    penalties: null,
    sport: "football",
    season: { id: 5, label: "1976/77", slug: "1976-77", start_year: 1976 },
    crowd: 30000,
    played_score: { maccabi: 1, opponent: 0 },
    wiki_page_id: 1,
    wiki_page_name: "x",
    previous: null,
    next: null,
    boxscore: null,
    ...over,
  };
}

describe("gameHeroModel: sides", () => {
  it("neutral win: Maccabi on the start side, the winner", () => {
    const m = gameHeroModel(game());
    expect(m.home).toEqual({ name: "מכבי תל אביב", score: 1, winner: true });
    expect(m.away).toEqual({ name: 'בית"ר תל אביב', score: 0, winner: false });
    expect(m.resultText).toBe("ניצחון");
    expect(m.note).toBeNull();
    expect(m.longScore).toBe(false);
  });

  it("home draw: no winner", () => {
    const m = gameHeroModel(
      game({ home_away: "home", score: { maccabi: 1, opponent: 1 }, result: "draw" }),
    );
    expect(m.home.winner).toBe(false);
    expect(m.away.winner).toBe(false);
    expect(m.resultText).toBe("תיקו");
  });

  it("home loss: the opponent's side wins", () => {
    const m = gameHeroModel(
      game({ home_away: "home", score: { maccabi: 2, opponent: 3 }, result: "loss" }),
    );
    expect(m.home).toMatchObject({ name: "מכבי תל אביב", score: 2, winner: false });
    expect(m.away).toMatchObject({ score: 3, winner: true });
    expect(m.resultText).toBe("הפסד");
  });

  it("away win: the opponent is home, Maccabi's box (away) wins", () => {
    const m = gameHeroModel(
      game({ home_away: "away", score: { maccabi: 2, opponent: 1 }, result: "win" }),
    );
    expect(m.home).toEqual({ name: 'בית"ר תל אביב', score: 1, winner: false });
    expect(m.away).toEqual({ name: "מכבי תל אביב", score: 2, winner: true });
  });

  it("unknown home / away: Maccabi on the start side, the fact is unknown, the title stays", () => {
    const m = gameHeroModel(game({ home_away: null }));
    expect(m.home.name).toBe("מכבי תל אביב");
    expect(m.away.name).toBe('בית"ר תל אביב');
    expect(m.facts.find((f) => f.label === "סוג משחק")?.value).toBeNull();
    expect(m.pageTitle).toContain('מכבי תל אביב נגד בית"ר תל אביב');
  });

  it("radius: Maccabi on the start side", () => {
    const m = gameHeroModel(game({ home_away: "radius" }));
    expect(m.home.name).toBe("מכבי תל אביב");
  });
});

describe("gameHeroModel: penalties, awarded, no score", () => {
  it("3:3 won on penalties: Maccabi wins, with the note", () => {
    const m = gameHeroModel(
      game({ score: { maccabi: 3, opponent: 3 }, result: "win", penalties: "won" }),
    );
    expect(m.home.winner).toBe(true);
    expect(m.away.winner).toBe(false);
    expect(m.resultText).toBe("ניצחון בפנדלים");
    expect(m.note).toBe("הוכרע בדו-קרב פנדלים");
  });

  it("1:1 lost on penalties: the opponent wins", () => {
    const m = gameHeroModel(
      game({ score: { maccabi: 1, opponent: 1 }, result: "loss", penalties: "lost" }),
    );
    expect(m.home.winner).toBe(false);
    expect(m.away.winner).toBe(true);
    expect(m.resultText).toBe("הפסד בפנדלים");
    expect(m.note).toBe("הוכרע בדו-קרב פנדלים");
  });

  it("awarded basketball: technical word, no note, unknown facts", () => {
    const m = gameHeroModel(
      game({
        sport: "basketball",
        score: { maccabi: 2, opponent: 1 },
        awarded: "win",
        kickoff: null,
        venue: null,
        crowd: null,
      }),
    );
    expect(m.resultText).toBe("ניצחון טכני");
    expect(m.note).toBeNull();
    expect(m.facts.map((f) => f.value)).toEqual([
      "יום רביעי, 1 ביוני 1977",
      null,
      null,
      null,
      "נייטרלי",
    ]);
  });

  it("awarded volleyball keeps the sets note", () => {
    const m = gameHeroModel(
      game({ sport: "volleyball", score: { maccabi: 3, opponent: 0 }, awarded: "win" }),
    );
    expect(m.resultText).toBe("ניצחון טכני");
    expect(m.note).toBe("התוצאה במערכות");
  });

  it("volleyball: sets note", () => {
    expect(gameHeroModel(game({ sport: "volleyball" })).note).toBe("התוצאה במערכות");
  });

  it("no score: no winner, null scores, unknown result", () => {
    const m = gameHeroModel(game({ score: null, result: null }));
    expect(m.home.score).toBeNull();
    expect(m.away.score).toBeNull();
    expect(m.home.winner || m.away.winner).toBe(false);
    expect(m.resultText).toBe("תוצאה לא ידועה");
    expect(m.h1).toBe('מכבי תל אביב, בית"ר תל אביב · תוצאה לא ידועה · גביע המדינה, גמר');
  });

  it("a football 0:0 is a real draw, scores stay 0", () => {
    const m = gameHeroModel(game({ score: { maccabi: 0, opponent: 0 }, result: "draw" }));
    expect(m.home.score).toBe(0);
    expect(m.away.score).toBe(0);
  });
});

describe("gameHeroModel: score size, lines, facts", () => {
  it("three-digit score is long, 94:85 is not", () => {
    const long = gameHeroModel(
      game({ sport: "basketball", score: { maccabi: 111, opponent: 73 } }),
    );
    expect(long.longScore).toBe(true);
    const short = gameHeroModel(
      game({ sport: "basketball", score: { maccabi: 94, opponent: 85 } }),
    );
    expect(short.longScore).toBe(false);
    expect(gameHeroModel(game({ score: { maccabi: 73, opponent: 100 } })).longScore).toBe(true);
  });

  it("competition line, with and without a fixture", () => {
    expect(gameHeroModel(game()).competitionLine).toBe("גביע המדינה · גמר");
    const none = gameHeroModel(game({ fixture: null }));
    expect(none.competitionLine).toBe("גביע המדינה");
    expect(none.h1.endsWith("גביע המדינה")).toBe(true);
  });

  it("h1 and title for the 1977 final", () => {
    const m = gameHeroModel(game());
    expect(m.h1).toBe('מכבי תל אביב 1, בית"ר תל אביב 0 · ניצחון · גביע המדינה, גמר');
    expect(m.pageTitle).toBe('מכבי תל אביב נגד בית"ר תל אביב · 1 ביוני 1977 · גביע המדינה');
  });

  it("title puts the home side first on an away game", () => {
    expect(gameHeroModel(game({ home_away: "away" })).pageTitle).toBe(
      'בית"ר תל אביב נגד מכבי תל אביב · 1 ביוני 1977 · גביע המדינה',
    );
  });

  it("facts of the 1977 final", () => {
    expect(gameHeroModel(game()).facts).toEqual([
      { label: "תאריך", value: "יום רביעי, 1 ביוני 1977" },
      { label: "שעה", value: "17:00" },
      { label: "מגרש", value: "אצטדיון רמת גן" },
      { label: "קהל", value: "30,000" },
      { label: "סוג משחק", value: "נייטרלי" },
    ]);
  });

  it("unknown kickoff alone", () => {
    const facts = gameHeroModel(game({ kickoff: null })).facts;
    expect(facts.find((f) => f.label === "שעה")?.value).toBeNull();
    expect(facts.find((f) => f.label === "מגרש")?.value).toBe("אצטדיון רמת גן");
  });

  it("breadcrumb: sport, season and competition; only the season is linked", () => {
    const m = gameHeroModel(game());
    expect(m.breadcrumb.map((b) => b.label)).toEqual(["כדורגל", "עונת 1976/77", "גביע המדינה"]);
    expect(m.breadcrumb.map((b) => b.kind)).toEqual(["sport", "season", "competition"]);
    expect(m.breadcrumb.map((b) => b.href)).toEqual([null, "/football/seasons/1976-77", null]);
  });
});

describe("nameParts", () => {
  it("splits after each slash and joins back to the name", () => {
    expect(nameParts("הפועל המעפיל/מנשה/עמק חפר")).toEqual(["הפועל המעפיל/", "מנשה/", "עמק חפר"]);
    expect(nameParts("מכבי תל אביב")).toEqual(["מכבי תל אביב"]);
    expect(nameParts("הפועל העמקים/זבולון").join("")).toBe("הפועל העמקים/זבולון");
    expect(nameParts("")).toEqual([""]);
  });
});
