import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameDetail } from "@/lib/api/types";
import { gameHeroModel } from "@/lib/game/hero";
import { GameHero } from "./game-hero";

function game(over: Partial<GameDetail> = {}): GameDetail {
  return {
    id: 1,
    played_on: "1977-05-28",
    kickoff: null,
    competition: { id: 2, name: "ליגה לאומית", official: true, kind: "league" },
    fixture: "מחזור 30",
    opponent: { id: 7, name: "הפועל עכו" },
    home_away: "away",
    venue: null,
    score: { maccabi: 2, opponent: 1 },
    result: "win",
    awarded: null,
    penalties: null,
    title: "championship",
    sport: "football",
    season: { id: 5, label: "1976/77", slug: "1976-77", start_year: 1976 },
    crowd: null,
    played_score: { maccabi: 2, opponent: 1 },
    wiki_page_id: 1,
    wiki_page_name: "x",
    previous: null,
    next: null,
    boxscore: null,
    ...over,
  };
}

const render = (over: Partial<GameDetail> = {}) =>
  renderToStaticMarkup(
    createElement(GameHero, { model: gameHeroModel(game(over)), sport: "football" }),
  );

describe("GameHero title badge", () => {
  it("has one pill with the words and a hidden trophy, after Maccabi's name", () => {
    const out = render();
    expect(out.match(/<p class="[^"]*pill[^"]*">/g)).toHaveLength(1);
    expect(out).toMatch(/pill[^>]*><svg [^>]*aria-hidden="true"[^>]*>.*<\/svg>זכייה באליפות<\/p>/);
    expect(out.indexOf("זכייה באליפות", out.indexOf("</h1>"))).toBeGreaterThan(
      out.indexOf("מכבי תל אביב", out.indexOf("</h1>")),
    );
  });

  it("marks only the titled side, the away one for an away game", () => {
    const out = render();
    expect(out.match(/titled/g)).toHaveLength(1);
    expect(out.indexOf("titled")).toBeGreaterThan(out.indexOf("הפועל עכו", out.indexOf("</h1>")));
  });

  it("has no pill and no titled side without a title", () => {
    const out = render({ title: null });
    expect(out).not.toContain("pill");
    expect(out).not.toContain("titled");
    expect(out).not.toContain("זכייה");
  });

  it("says the words in the h1 once, after the result", () => {
    const h1 = render().match(/<h1[^>]*>(.*?)<\/h1>/)?.[1];
    expect(h1).toBe("הפועל עכו 1, מכבי תל אביב 2 · ניצחון · זכייה באליפות · ליגה לאומית, מחזור 30");
  });
});
