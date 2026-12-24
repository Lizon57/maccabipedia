import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardsGame, derby, mkBoxscore, NAMES } from "@/lib/game/boxscore.fixtures";
import { buildTimeline } from "@/lib/game/timeline";
import { FootballTimeline } from "./football-timeline";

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

  it("gives every event a card with the full names, for the pointer: no browser tooltip", () => {
    const out = html(derby());
    const model = buildTimeline(derby(), NAMES);
    const events = (model?.labels.length ?? 0) + (model?.marks.length ?? 0);
    expect(out.match(/data-event-card/g)).toHaveLength(events);
    // A button each, closed, with the event in words, in the order of the game.
    const names = [...out.matchAll(/<button[^>]*aria-label="([^"]+)"/g)];
    expect(names).toHaveLength(events);
    const minutes = names.map((m) => Number(/^דקה (\d+)/.exec(m[1] ?? "")?.[1]));
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    // The chip has the surname, the card the whole name.
    expect(out).toContain("<strong>סטיפה פריצה</strong>");
    expect(out).not.toContain("title=");
  });

  it("writes who gave the assist under the scorer, and explains its icon", () => {
    const out = html(derby());
    expect(out).toMatch(/_assist_[^"]*"><svg[\s\S]*?<\/svg>דן ביטון</); // two of that surname play
    expect(out).toContain("בישול");
  });

  it("writes every minute in dir=ltr", () => {
    expect(html(derby())).toMatch(/_minute_[^"]*" dir="ltr">3′<\/span>/);
  });

  it("draws both goals of a player with no known minute", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "ישראל ישראלי" }, { name: "דן כהן" }],
      opponent: [],
      events: [
        { side: "maccabi", who: "ישראל ישראלי", event: "goal", minute: 12 },
        { side: "maccabi", who: "דן כהן", event: "goal", minute: null },
        { side: "maccabi", who: "דן כהן", event: "goal", minute: null },
      ],
    });
    expect(html(box).match(/aria-label="דקה לא ידועה, שער[^"]*דן כהן"/g)).toHaveLength(2);
  });
});

describe("timeline cards", () => {
  const css = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");

  it("takes no room while closed: not laid out, shown only by an open or hovered event", () => {
    const card = css("./timeline-card.module.css");
    expect(card).toMatch(/\.card\s*\{[^}]*display:\s*none/);
    expect(card).not.toMatch(/visibility:\s*hidden/);
    const event = css("./timeline-event.module.css");
    expect(event).toMatch(/\.event\[data-open\] > \[data-event-card\]\s*\{\s*display:\s*flex/);
    expect(event).toMatch(/\.event:hover:not\(\[data-hushed\]\) > \[data-event-card\]/);
  });

  it("reads the events in the order of the game, not of where they are drawn", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "ישראל ישראלי" }, { name: "דן כהן" }],
      opponent: [{ name: "אורח" }],
      events: [
        { side: "maccabi", who: "דן כהן", event: "goal", minute: 63 },
        { side: "maccabi", who: "ישראל ישראלי", event: "goal", minute: 12 },
        { side: "opponent", who: "אורח", event: "yellow", minute: 44 },
        { side: "opponent", who: "אורח", event: "goal", minute: 45 },
      ],
    });
    const out = html(box);
    const minutes = [...out.matchAll(/<button[^>]*aria-label="דקה (\d+)/g)].map((m) =>
      Number(m[1]),
    );
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    expect(minutes.length).toBeGreaterThan(2);
  });
});
