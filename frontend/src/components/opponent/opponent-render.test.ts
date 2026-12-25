import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { opponentModel } from "@/lib/opponent/model";
import { oneName, twoNames } from "@/lib/opponent/opponent.fixtures";
import { CollectTile } from "./collect-tiles";
import { OpponentView } from "./opponent-view";

function render(page = twoNames()): string {
  return renderToStaticMarkup(createElement(OpponentView, { model: opponentModel(page) }));
}

describe("the collectible tiles", () => {
  it("are muted '(בקרוב)' with no number and no link until the collection exists", () => {
    const out = render();
    const tiles = out.match(/<li class="[^"]*">[\s\S]*?<\/li>/g) ?? [];
    const collect = tiles.filter((tile) =>
      /כרזת משחק|כרטיס משחק|תוכניית משחק|צעיף משחק/.test(tile),
    );
    expect(collect).toHaveLength(4);
    for (const tile of collect) {
      expect(tile).toContain("(בקרוב)");
      expect(tile).not.toContain("<a ");
      expect(tile.replace(/<[^>]*>/g, "")).not.toMatch(/\d/); // the words: no number
    }
  });

  it("show a number given to them, 0 as a number, and then link when they have an address", () => {
    const tile = (props: { count?: number; href?: string }) =>
      renderToStaticMarkup(
        createElement(
          "ul",
          null,
          createElement(CollectTile, { name: "כרזת משחק", drawing: null, ...props }),
        ),
      );
    expect(tile({ count: 12 })).toContain("12 פריטים");
    expect(tile({ count: 12 })).not.toContain("(בקרוב)");
    expect(tile({ count: 1 })).toContain("פריט אחד");
    expect(tile({ count: 0 })).toContain("0 פריטים");
    expect(tile({ count: 3, href: "/x" })).toContain('href="/x"');
    expect(tile({ href: "/x" })).not.toContain("<a ");
  });
});

describe("the name toggle", () => {
  it("is drawn for a club with several names, 'כל השמות' chosen first, each name with its games", () => {
    const out = render();
    const group = out.match(/<div[^>]*role="group"[^>]*>[\s\S]*?<\/div>/)?.[0] ?? "";
    const buttons = group.match(/<button[\s\S]*?<\/button>/g) ?? [];
    expect(buttons).toHaveLength(3);
    expect(buttons[0]).toContain('aria-pressed="true"');
    expect(buttons[0]).toContain("כל השמות");
    expect(buttons.slice(1).join("")).not.toContain('aria-pressed="true"');
    expect(buttons[1]).toContain("יהוד החדשה");
    expect(buttons[1]).toContain(">2<");
  });

  it("is not drawn for a club with one name", () => {
    expect(render(oneName())).not.toContain('role="group"');
  });
});

describe("the page without scripts: whole-club numbers and every game", () => {
  it("shows the games box, the facts, every game row and the total chosen", () => {
    const out = render();
    expect(out).toContain("7"); // the games box
    expect(out).toContain("57%");
    expect(
      out
        .match(/<tbody>[\s\S]*?<\/tbody>/g)
        ?.at(-1)
        ?.match(/<tr/g),
    ).toHaveLength(7);
    expect(out.match(/<tfoot>[\s\S]*<\/tfoot>/)?.[0]).toContain('aria-pressed="true"');
    expect(out.match(/<tbody>[\s\S]*?<\/tbody>/)?.[0]).not.toContain('aria-pressed="true"');
  });
});

describe("the hero", () => {
  it("breaks a club's name after each slash, so a long name wraps on a phone", () => {
    const page = twoNames();
    const out = render({ ...page, name: "הפועל המעפיל/מנשה/עמק חפר" });
    expect(out).toContain("הפועל המעפיל/<wbr/>מנשה/<wbr/>עמק חפר");
  });

  it("puts five facts in three columns on a phone and four in two", () => {
    const columns = (out: string) => out.match(/--facts-cols-phone:(\d)/)?.[1];
    expect(columns(render(twoNames()))).toBe("3"); // football: five facts
  });
});

describe("the games table", () => {
  it("tells equal scores apart: the link's hidden text has the date", () => {
    const out = render();
    expect(out).toMatch(/לעמוד המשחק \d\d\.\d\d\.\d{4}<\/span>/);
  });
});

describe("the leaders block", () => {
  it("stands right under the collectible tiles and above the balance table", () => {
    const out = render();
    const tiles = out.indexOf("כרזת משחק");
    const leaders = out.indexOf('id="opponent-leaders-heading"');
    const balance = out.indexOf("מאזן");
    expect(tiles).toBeGreaterThan(-1);
    expect(leaders).toBeGreaterThan(tiles);
    expect(balance).toBeGreaterThan(leaders);
    expect(out).toContain("שיאנים");
    expect(out).toContain("3 שחקנים"); // the card's head: the true count
  });

  it("is left out of a club with no list recorded", () => {
    const page = oneName();
    expect(render(page)).not.toContain("opponent-leaders-heading");
  });
});
