import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { achievement, competitionPage, season } from "@/lib/competition/competition.fixtures";
import { competitionModel } from "@/lib/competition/model";
import { CompetitionView } from "./competition-view";

const render = (count: number, changes = {}) =>
  renderToStaticMarkup(
    createElement(CompetitionView, { model: competitionModel(competitionPage(count, changes)) }),
  );

const sections = (out: string) =>
  [
    "competition-seasons",
    "competition-leaders-heading",
    "competition-balance",
    "competition-memory",
    "competition-games",
  ].filter((id) => out.includes(`id="${id}"`));

describe("what the competition page shows, by its number of games", () => {
  it("one game: the seasons and the list", () => {
    expect(sections(render(1))).toEqual(["competition-seasons", "competition-games"]);
  });

  it("2 to 5 games: the balance table between them, by place only", () => {
    const out = render(4);
    expect(sections(out)).toEqual([
      "competition-seasons",
      "competition-balance",
      "competition-games",
    ]);
    expect(out).toContain("איפה");
    expect(out).not.toContain("תוכן עניינים");
  });

  it("6 games and more: every section and the contents list", () => {
    const out = render(8);
    expect(sections(out)).toHaveLength(5);
    expect(out).toContain("תוכן עניינים");
  });
});

describe("the season table", () => {
  const many = Array.from({ length: 14 }, (_, i) => season(2020 - i));

  it("draws 10 seasons, then the button", () => {
    const out = render(8, { seasons: many });
    expect(out).toContain("2011/12");
    expect(out).not.toContain("2010/11");
    expect(out).toContain('aria-label="הצג הכל, עונה אחר עונה"');
    expect(render(8)).not.toContain('aria-label="הצג הכל, עונה אחר עונה"');
  });

  it("has a title game column only when a season has one", () => {
    expect(render(8)).not.toContain("משחק הזכייה");
    const game = competitionPage(8).games[0];
    const won = season(2023, { achievements: [achievement(null, "trophy")], title_game: game });
    expect(render(8, { seasons: [won] })).toContain("משחק הזכייה");
  });

  it("says a dash, not 0, for a season with a result and no game", () => {
    const bare = season(1974, {
      achievements: [achievement(null, "trophy")],
      games: 0,
      wins: 0,
      losses: 0,
    });
    const out = render(8, { seasons: [bare] });
    const table = out.slice(out.indexOf("<tbody"), out.indexOf("</tbody>"));
    expect(table).not.toMatch(/>0</);
    // games, wins, draws, losses
    expect(table.match(/>–</g)).toHaveLength(4);
  });

  it("has the switch from 3 wins", () => {
    expect(render(8, { won: 2 })).not.toContain("זכיות (2)");
    expect(render(8, { won: 3 })).toContain("זכיות (3)");
  });
});
