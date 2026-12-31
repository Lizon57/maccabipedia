import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlayerIcon } from "@/components/ui/player-icons";
import { squadModel } from "@/lib/season/squad";
import { coach, player, seasonWith } from "@/lib/season/squad.fixtures";
import { PlayerCard } from "./player-card";
import { SquadSection } from "./squad-section";
import { WordsText } from "./words";

const html = (node: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(node);
const count = (text: string, part: string) => text.split(part).length - 1;

const ICONS = {
  captain: createElement(PlayerIcon, { kind: "captain" }),
  foreign: createElement(PlayerIcon, { kind: "foreign" }),
};

function cardHtml(
  over: Parameters<typeof player>[0],
  sport: "football" | "basketball" = "football",
): string {
  const position = sport === "football" ? "attacker" : "guard";
  const model = squadModel(seasonWith(sport, { players: [player({ position, ...over })] }));
  const card = model?.rows[0]?.cards[0];
  if (!card) throw new Error("no card");
  return html(createElement(PlayerCard, { card, topScorerLabel: "מלך השערים", icons: ICONS }));
}

describe("WordsText", () => {
  it("shows the phone form to the eye and the full form once to a reader", () => {
    const out = html(createElement(WordsText, { words: { full: "46 משחקים", short: "46 מש׳" } }));
    expect(out).toContain('aria-hidden="true"');
    expect(count(out, "46 מש׳")).toBe(1);
    // The full form is in two spans: the wide-screen one and the reader-only one under 48rem.
    expect(count(out, "46 משחקים")).toBe(2);
  });
  it("is one plain span when the words do not change", () => {
    const out = html(createElement(WordsText, { words: { full: "17 שערים", short: "17 שערים" } }));
    expect(count(out, "17 שערים")).toBe(1);
    expect(out).not.toContain("aria-hidden");
  });
});

describe("PlayerCard", () => {
  it("reads the top scorer's title for a screen reader", () => {
    const out = cardHtml({ games: 46, scored: 17, top_scorer: true });
    expect(out).toContain("<mark");
    expect(out).toContain('class="sr-only"> (מלך השערים)');
  });
  it("names the icons and shows number 0 but no badge for no number", () => {
    const out = cardHtml({ number: 0, captain: true, foreign: true });
    expect(out).toContain('aria-label="קפטן"');
    expect(out).toContain('aria-label="שחקן זר"');
    expect(out).toMatch(/_number-badge_\w+">0</);
    expect(cardHtml({ number: null })).not.toMatch(/_number-badge_/);
  });
});

describe("PlayerCard height (T82)", () => {
  it("follows the name, and the cut name keeps its whole text in a title", () => {
    const out = cardHtml({ name: "שם ארוך", height_cm: 198 }, "basketball");
    expect(out).toContain('title="שם ארוך"');
    expect(out.indexOf("1.98")).toBeGreaterThan(out.indexOf("שם ארוך</span>"));
    expect(out.indexOf("1.98")).toBeLessThan(out.indexOf("משחקים"));
  });
  it("leaves a card with no height as it was: nothing cut, no title", () => {
    for (const out of [
      cardHtml({ height_cm: null }, "basketball"),
      cardHtml({ height_cm: 198 }, "football"),
    ]) {
      expect(out).not.toContain("title=");
      expect(out).not.toMatch(/_(head|cut|height)_/);
    }
  });
});

describe("SquadSection", () => {
  const model = squadModel(
    seasonWith("football", {
      coaches: [coach({})],
      players: [
        player({ position: "attacker", games: 40, scored: 9, top_scorer: true, home_player: true }),
      ],
    }),
  );

  it("is a labelled section with the staff card, a position and the legend", () => {
    if (!model) throw new Error("no model");
    const out = html(createElement(SquadSection, { model }));
    expect(out).toContain('aria-labelledby="squad-heading"');
    expect(out).toContain("סגל וצוות מקצועי");
    expect(out).toContain("הצוות המקצועי");
    expect(out).toContain("התקפה");
    expect(out).toContain("מלך השערים");
    // The icon on the card itself: the legend's has no label.
    expect(out).toContain('aria-label="שחקן בית"');
  });
  it("has no href and no script", () => {
    if (!model) throw new Error("no model");
    const out = html(createElement(SquadSection, { model }));
    expect(out).not.toContain("href=");
    expect(out).not.toContain("<script");
  });
});

describe("the whole squad card is the link", () => {
  const page = (has_page: boolean) => ({
    person: { id: 4, name: "דן", placeholder: false, has_page },
  });
  it("covers the card with the name's link; a card with no page has none", () => {
    expect(cardHtml(page(true))).toMatch(/<a [^>]*_cover_/);
    expect(cardHtml({ ...page(true), height_cm: 198 }, "basketball")).toMatch(/<a [^>]*_cover_/);
    expect(cardHtml(page(false))).not.toContain("<a ");
  });
  it("answers the mouse only when the card is the link", () => {
    expect(cardHtml(page(true))).toContain("_linked_");
    expect(cardHtml(page(false))).not.toContain("_linked_");
  });
});
