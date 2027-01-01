import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameDetail } from "@/lib/api/types";
import { derby, mkBoxscore } from "@/lib/game/boxscore.fixtures";
import { gameModel } from "@/lib/game/model";
import { basketballGame, volleyballGame } from "@/lib/game/period-stats.fixtures";
import { Boxscore } from "./boxscore";

const NO_DATA = "אין עדיין נתוני הרכב ומהלך משחק למשחק זה";

function game(over: Partial<GameDetail> = {}): GameDetail {
  return {
    id: 1,
    played_on: "2020-01-01",
    kickoff: null,
    competition: { id: 1, name: "ליגה", official: true, kind: "league" },
    fixture: null,
    opponent: { id: 7, name: "הפועל תל אביב" },
    home_away: "home",
    venue: null,
    score: { maccabi: 3, opponent: 2 },
    result: "win",
    awarded: null,
    penalties: null,
    title: null,
    sport: "football",
    season: { id: 5, label: "2019/20", slug: "2019-20", start_year: 2019 },
    crowd: null,
    played_score: { maccabi: 3, opponent: 2 },
    wiki_page_id: 1,
    wiki_page_name: "x",
    opponent_has_page: true,
    venue_page_id: null,
    competition_page_id: null,
    previous: null,
    next: null,
    items: [],
    boxscore: derby(),
    ...over,
  };
}

const html = (g: GameDetail, sport: "football" | "basketball" | "volleyball" = "football") => {
  const { boxscore, keepsakes } = gameModel({ ...g, sport });
  return renderToStaticMarkup(createElement(Boxscore, { model: boxscore, keepsakes }));
};

describe("Boxscore", () => {
  it("draws the timeline and the lineups of a game with a boxscore", () => {
    const out = html(game());
    expect(out).toContain("מהלך המשחק");
    expect(out).toContain("הרכבים");
    expect(out).not.toContain(NO_DATA);
  });

  it("draws the parts of an awarded game that was played, and nothing for one that was not", () => {
    expect(html(game({ awarded: "win" }))).toBe(html(game()));
    expect(html(game({ awarded: "loss", boxscore: null }))).toBe("");
  });

  it("says there is no data when the game has no boxscore (or an old API sends none)", () => {
    expect(html(game({ boxscore: null }))).toContain(NO_DATA);
    expect(html(game({ boxscore: undefined as never }))).toContain(NO_DATA);
  });

  it("says there is no data for a football boxscore with no players and no known minute", () => {
    const empty = mkBoxscore({ maccabi: [], opponent: [], events: [] });
    expect(html(game({ boxscore: empty }))).toContain(NO_DATA);
  });
});

describe("the game's ticket (T182)", () => {
  // A ticket we hold, by its file page: the list of stored pictures.
  const items = [{ kind: "ticket" as const, wiki_page_id: 59485 }];

  it("stands after the lineups and before the notes, and opens its file", () => {
    const out = html(game({ items }));
    const at = ["הרכבים", "כרטיס המשחק", "notes-heading"].map((word) => out.indexOf(word));
    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(out).toMatch(/<a href="[^"]*\/collectibles\/59485-[^"]*"/);
  });

  it("is there for a game with nothing else to tell", () => {
    expect(html(game({ items, awarded: "win", boxscore: null }))).toContain("כרטיס המשחק");
    expect(html(game({ items, boxscore: null }))).toContain("כרטיס המשחק");
  });
});

describe("Boxscore with no players (T64)", () => {
  const named = (maccabi: string | null, opponent: string | null) => {
    const box = mkBoxscore({ maccabi: [], opponent: [], events: [] });
    const [m, o] = box.sides;
    const person = (name: string) => ({ id: 70, name, placeholder: false, has_page: false });
    if (m && maccabi) m.coach = person(maccabi);
    if (o && opponent) o.coach = person(opponent);
    return box;
  };

  it("shows the no-data line and a coaches card when only coaches are known", () => {
    const out = html(game({ boxscore: named("יעקב", "יחיאל") }));
    expect(out).toContain(NO_DATA);
    expect(out).toContain("מאמנים");
    expect(out).toContain("יעקב");
    expect(out.indexOf(NO_DATA)).toBeLessThan(out.indexOf("מאמנים"));
  });

  it("writes the title in the singular for one coach, and has no card for none", () => {
    const one = html(game({ boxscore: named(null, "יחיאל") }));
    expect(one).toContain("מאמן");
    expect(one).not.toContain("מאמנים");
    expect(html(game({ boxscore: named(null, null) }))).not.toContain("מאמן");
  });

  it("shows the coach card in basketball and volleyball too", () => {
    for (const sport of ["basketball", "volleyball"] as const) {
      const out = html(game({ boxscore: named("יעקב", null) }), sport);
      expect(out).toContain(NO_DATA);
      expect(out).toContain("יעקב");
    }
  });

  it("keeps the coach in the table's heading, with no card, where a table is drawn", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "שחקן" }],
      opponent: [{ name: "אחר" }],
      events: [],
      coaches: { maccabi: "יעקב", opponent: "יחיאל" },
    });
    expect(html(game({ boxscore: box }))).not.toContain("מאמנים");
  });
});

describe("Boxscore with periods but no players (T64)", () => {
  it("draws the strip and the coaches, without the no-data line", () => {
    for (const [sport, make] of [
      ["basketball", basketballGame],
      ["volleyball", volleyballGame],
    ] as const) {
      const box = make();
      for (const side of box.sides) side.players = [];
      const out = html(game({ boxscore: box }), sport);
      expect(out).toContain("מהלך המשחק");
      expect(out).not.toContain(NO_DATA);
      expect(out).toContain("מאמן");
    }
  });
});
