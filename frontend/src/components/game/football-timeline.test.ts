import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { derby, mkBoxscore, NAMES } from "@/lib/game/boxscore.fixtures";
import { buildTimeline } from "@/lib/game/timeline";
import { FootballTimeline } from "./football-timeline";

function html(box: ReturnType<typeof derby>): string {
  const model = buildTimeline(box, NAMES);
  if (!model) throw new Error("no timeline");
  return renderToStaticMarkup(createElement(FootballTimeline, { model }));
}

/** The event buttons of the markup (the ones with a card beside them): name and shown content. */
function eventButtons(out: string): { name: string; inner: string }[] {
  return out
    .split("<button")
    .slice(1)
    .filter((chunk) => chunk.includes("data-event-card"))
    .map((chunk) => ({
      name: /aria-label="([^"]+)"/.exec(chunk)?.[1] ?? "",
      inner: chunk.slice(chunk.indexOf(">") + 1, chunk.indexOf("</button>")),
    }));
}

describe("FootballTimeline", () => {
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
    const names = eventButtons(out).map((b) => b.name);
    expect(names).toHaveLength(events);
    const minutes = names.map((name) => Number(/דקה (\d+)/.exec(name)?.[1]));
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    // The chip has the surname, the card the whole name.
    expect(out).toContain("<strong>סטיפה פריצה</strong>");
    expect(out).not.toContain("title=");
  });

  it("names every goal button by the text it shows, then the sentence (WCAG 2.5.3)", () => {
    const box = mkBoxscore({
      maccabi: [{ name: "ישראל ישראלי" }, { name: "דן כהן" }],
      opponent: [{ name: "אורח" }],
      events: [
        { side: "maccabi", who: "ישראל ישראלי", event: "goal", minute: 12, how: "penalty" },
        { side: "maccabi", who: "דן כהן", event: "goal", minute: null },
        { side: "opponent", who: "אורח", event: "goal", minute: 70 },
      ],
    });
    for (const out of [html(box), html(derby())]) {
      const goals = eventButtons(out).filter((b) => b.inner.includes("_name_"));
      expect(goals.length).toBeGreaterThan(2);
      for (const { name, inner } of goals) {
        // The text on the button as a reader gets it; the `*` of an unknown minute is a sign.
        const shown = inner
          .replace(/<[^>]*>/g, "")
          .replace(/\*/g, "")
          .replace(/\s+/g, " ")
          .trim();
        expect(name.startsWith(`${shown}, `), `${name} / ${shown}`).toBe(true);
      }
    }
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
    expect(html(box).match(/aria-label="[^"]*, דקה לא ידועה, שער[^"]*דן כהן"/g)).toHaveLength(2);
  });
});

describe("timeline cards", () => {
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
    const minutes = eventButtons(out).map((b) => Number(/דקה (\d+)/.exec(b.name)?.[1]));
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    expect(minutes.length).toBeGreaterThan(2);
  });
});
