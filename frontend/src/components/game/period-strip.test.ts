import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { basketballGame, GOLDEN_SET, volleyballGame } from "@/lib/game/period-stats.fixtures";
import { buildPeriods } from "@/lib/game/periods";
import { PeriodStrip } from "./period-strip";

const html = (boxscore: Parameters<typeof buildPeriods>[0], sport: "basketball" | "volleyball") => {
  const [maccabi, opponent] = boxscore.sides;
  const model = buildPeriods(boxscore, sport, {
    maccabi: maccabi?.team_name ?? "",
    opponent: opponent?.team_name ?? "",
  });
  if (!model) throw new Error("the fixture has no periods");
  return renderToStaticMarkup(createElement(PeriodStrip, { model }));
};

describe("PeriodStrip", () => {
  it("draws a card per quarter with its lead chip, and the legend", () => {
    const out = html(basketballGame(), "basketball");
    expect(out).toContain("מהלך המשחק");
    expect(out).toContain("רבע 4");
    // The bars' numbers are the quarter's score; its own line is for screen readers.
    expect(out).toContain('<p class="sr-only" dir="ltr">17:27<');
    expect(out).toMatch(/bar-value[^>]*>17<[\s\S]*bar-value[^>]*>27</);
    expect(out).toContain("פיגור 10");
    expect(out).toContain("אחרי הרבע");
    expect(out).toContain("מכבי תל אביב");
    expect(out).toContain("ריאל מדריד");
  });

  it("draws a volleyball strip: the sets Maccabi won, the golden set and its winner in words", () => {
    const out = html(volleyballGame(GOLDEN_SET), "volleyball");
    expect(out).toContain("במערכות");
    expect(out).toContain("מערכת זהב");
    expect(out.match(/<li class="[^"]*_won_[^"]*"/g)?.length).toBeGreaterThanOrEqual(3);
    expect(out).toContain("מערכה שמכבי ניצחה");
    // The golden set shows its winner in words in place of a count chip.
    expect(out).toMatch(/_words_[^>]*>מכבי ניצחה</);
    expect(out).not.toContain("3:2<");
  });

  it("hides the bars from screen readers", () => {
    expect(html(basketballGame(), "basketball")).toContain('aria-hidden="true"');
  });
});
