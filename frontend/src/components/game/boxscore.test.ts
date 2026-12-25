import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameDetail } from "@/lib/api/types";
import { derby, mkBoxscore } from "@/lib/game/boxscore.fixtures";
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
    previous: null,
    next: null,
    boxscore: derby(),
    ...over,
  };
}

const html = (g: GameDetail, sport: "football" | "basketball" | "volleyball" = "football") =>
  renderToStaticMarkup(createElement(Boxscore, { game: g, sport }));

describe("Boxscore", () => {
  it("draws the timeline and the lineups of a game with a boxscore", () => {
    const out = html(game());
    expect(out).toContain("מהלך המשחק");
    expect(out).toContain("הרכבים");
    expect(out).not.toContain(NO_DATA);
  });

  it("draws nothing for an awarded game, even when a boxscore is attached", () => {
    expect(html(game({ awarded: "win" }))).toBe("");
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
