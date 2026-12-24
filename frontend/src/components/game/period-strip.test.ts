import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  basketballGame,
  GOLDEN_SET,
  halvesOnly,
  volleyballGame,
} from "@/lib/game/period-stats.fixtures";
import { PeriodStrip } from "./period-strip";

const html = (
  boxscore: Parameters<typeof PeriodStrip>[0]["boxscore"],
  sport: "basketball" | "volleyball",
) => renderToStaticMarkup(createElement(PeriodStrip, { boxscore, sport }));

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

  it("draws two מחצית cards for a halves-only game", () => {
    const out = html(basketballGame(halvesOnly()), "basketball");
    expect(out).toContain("מחצית 1");
    expect(out).toContain("מחצית 2");
    expect(out).not.toContain("רבע");
  });

  it("draws nothing without periods", () => {
    expect(html(basketballGame([]), "basketball")).toBe("");
  });

  it("marks the sets Maccabi won and names the golden set", () => {
    const out = html(volleyballGame(GOLDEN_SET), "volleyball");
    expect(out).toContain("מערכת זהב");
    expect(out.match(/class="[^"]*won[^"]*"/g)?.length).toBeGreaterThanOrEqual(3);
    expect(out).toContain("במערכות");
  });

  it("writes the golden set's winner in place of the count chip, for either winner", () => {
    const won = html(volleyballGame(GOLDEN_SET), "volleyball");
    expect(won).toMatch(/_words_[^>]*>מכבי ניצחה</);
    expect(won).not.toMatch(/>היריבה ניצחה</);
    expect(won).not.toContain("3:2<");
    const lost = html(
      volleyballGame(
        GOLDEN_SET.map((s) => (s.kind === "golden_set" ? { ...s, maccabi: 12, opponent: 15 } : s)),
      ),
      "volleyball",
    );
    expect(lost).toMatch(/_words_[^>]*>היריבה ניצחה</);
    expect(lost).not.toMatch(/>מכבי ניצחה</);
  });

  it("hides the bars from screen readers", () => {
    expect(html(basketballGame(), "basketball")).toContain('aria-hidden="true"');
  });
});
