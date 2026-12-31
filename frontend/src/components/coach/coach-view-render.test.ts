import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Sport } from "@/lib/api/types";
import { coachPage } from "@/lib/coach/coach.fixtures";
import { coachModel } from "@/lib/coach/model";
import { CoachView } from "./coach-view";

const render = (games: number, sport: Sport = "football") =>
  renderToStaticMarkup(
    createElement(CoachView, { model: coachModel(coachPage(games, sport), "2026-12-31") }),
  );

const sections = (out: string) =>
  ["moments-heading", "career-heading", "best-games-heading", "coach-games"].filter((id) =>
    out.includes(`id="${id}"`),
  );

describe("what the coach page shows, by his number of games", () => {
  it("one game: the titles card at every width, and the one game's row", () => {
    const out = render(1);
    expect(sections(out)).toEqual(["coach-games"]);
    expect(out).toContain('aria-labelledby="titles-heading"');
    expect(out).not.toMatch(/class="_titles-card_[^"]*" aria-labelledby="titles-heading"/);
    expect(out).toMatch(/href="\/football\/games\/\d+"/);
  });

  it("2 to 5 games: the career, then the games", () => {
    expect(sections(render(4))).toEqual(["career-heading", "coach-games"]);
  });

  it("6 games and more: the high points too", () => {
    expect(sections(render(8))).toEqual(["moments-heading", "career-heading", "coach-games"]);
  });

  it("adds the best games in basketball only", () => {
    expect(sections(render(8, "basketball"))).toContain("best-games-heading");
    expect(sections(render(8, "volleyball"))).not.toContain("best-games-heading");
  });

  it("speaks of no draw outside football", () => {
    expect(render(8)).toContain('title="תיקו"');
    for (const sport of ["basketball", "volleyball"] as const) {
      const out = render(8, sport);
      expect(out).not.toContain('title="תיקו"');
      expect(out).not.toContain(">תיקו<");
    }
  });
});
