import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardsGame, derby, mkBoxscore, NAMES } from "@/lib/game/boxscore.fixtures";
import { buildTimeline } from "@/lib/game/timeline";
import { FootballTimeline, uniqueKeys } from "./football-timeline";

function html(box: ReturnType<typeof derby>): string {
  const model = buildTimeline(box, NAMES);
  if (!model) throw new Error("no timeline");
  return renderToStaticMarkup(createElement(FootballTimeline, { model }));
}

describe("FootballTimeline", () => {
  it("shows the red-card legend only when the game has a red or a second yellow", () => {
    expect(html(derby())).not.toContain("כרטיס אדום");
    expect(html(cardsGame())).toContain("כרטיס אדום");
  });

  it("always has the yellow-card and swap legend entries", () => {
    const out = html(derby());
    expect(out).toContain("כרטיס צהוב");
    expect(out).toContain("חילוף");
  });

  it("writes the score chip of a goal in dir=ltr, Maccabi first", () => {
    const out = html(derby());
    expect(out).toMatch(/<span class="[^"]*_chip_[^"]*" dir="ltr">1:0<\/span>/);
    expect(out).toMatch(/dir="ltr">3:2<\/span>/);
  });

  it("writes every minute in dir=ltr", () => {
    expect(html(derby())).toMatch(/_minute_[^"]*" dir="ltr">3′<\/span>/);
  });

  it("gives two identical goal texts (a player with two goals at `*`) different keys", () => {
    const keys = uniqueKeys(["דקה לא ידועה: כהן", "דקה 12: לוי", "דקה לא ידועה: כהן"]).map(
      (k) => k.key,
    );
    expect(new Set(keys).size).toBe(3);
  });

  it("renders both of them", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "ישראל ישראלי" }, { name: "דן כהן" }],
      opponent: [],
      events: [
        { side: "maccabi", who: "ישראל ישראלי", event: "goal", minute: 12 },
        { side: "maccabi", who: "דן כהן", event: "goal", minute: null },
        { side: "maccabi", who: "דן כהן", event: "goal", minute: null },
      ],
    });
    expect(html(box).match(/דקה לא ידועה: כהן/g)).toHaveLength(2);
  });
});
