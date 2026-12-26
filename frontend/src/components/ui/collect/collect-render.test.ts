import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type CollectItems, CollectTile, CollectTiles } from "./collect-tiles";

const NAMES = ["כרזות משחק", "כרטיסי משחק", "תוכניות משחק", "צעיפי משחק"];

describe("the collectible tiles", () => {
  it("are four, in order, each '(בקרוב)' with no number, no link and no total until the collection exists", () => {
    const out = renderToStaticMarkup(createElement(CollectTiles, { id: "opponent-collect" }));
    const tiles = out.match(/<li class="[^"]*">[\s\S]*?<\/li>/g) ?? [];
    const names = NAMES;
    const collect = tiles.filter((tile) => names.some((name) => tile.includes(name)));
    expect(collect).toHaveLength(4);
    collect.forEach((tile, i) => {
      expect(tile).toContain(names[i] as string);
      expect(tile).toContain("(בקרוב)");
      expect(tile).not.toContain("<a ");
      expect(tile.replace(/<[^>]*>/g, "")).not.toMatch(/\d/); // the words: no number
    });
    expect(
      out.match(
        /<section[^>]*aria-labelledby="opponent-collect"[\s\S]*?<\/h2>[\s\S]*?<\/div>/,
      )?.[0],
    ).not.toContain("פריטים");
  });

  const tile = (props: { count?: number; href?: string }) =>
    renderToStaticMarkup(
      createElement(
        "ul",
        null,
        createElement(CollectTile, { kind: "poster", name: "כרזות משחק", ...props }),
      ),
    );
  const words = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "");

  it("say the number and its word: 'פריט' for 1, 'פריטים' otherwise, 0 a number", () => {
    expect(words(tile({ count: 0 }))).toBe("כרזות משחק 0 פריטים");
    expect(words(tile({ count: 1 }))).toBe("כרזות משחק 1 פריט");
    expect(words(tile({ count: 128 }))).toBe("כרזות משחק 128 פריטים");
    expect(words(tile({ count: 1234 }))).toBe("כרזות משחק 1,234 פריטים");
    expect(tile({ count: 1234 })).toContain("big");
    expect(tile({ count: 128 })).not.toContain("big");
    expect(tile({ count: 12 })).not.toContain("(בקרוב)");
  });

  it("link only with an address and at least one item", () => {
    expect(tile({ count: 3, href: "/x" })).toContain('href="/x"');
    expect(tile({ count: 0, href: "/x" })).not.toContain("<a ");
    expect(tile({ href: "/x" })).not.toContain("<a ");
    expect(tile({ count: 3 })).not.toContain("<a ");
  });

  it("show the total when all four counts are known, and none when one is missing", () => {
    const render4 = (items: CollectItems) =>
      renderToStaticMarkup(createElement(CollectTiles, { id: "x", items }));
    const four = {
      poster: { count: 1 },
      ticket: { count: 46 },
      program: { count: 128 },
      scarf: { count: 0 },
    };
    expect(render4(four)).toContain("175 פריטים"); // 1 + 46 + 128 + 0
    const { scarf: _scarf, ...three } = four;
    expect(render4(three)).not.toContain("175");
  });

  it("fold: the bar folds (its id kept) and the total is not shown while open", () => {
    const four = {
      poster: { count: 1 },
      ticket: { count: 46 },
      program: { count: 128 },
      scarf: { count: 0 },
    };
    const out = renderToStaticMarkup(
      createElement(CollectTiles, { id: "collect-heading", fold: true, items: four }),
    );
    expect(out).toContain('id="collect-heading"');
    expect(out).toContain("sign-upright"); // the fold's plus and minus
    expect(out).not.toContain("175");
  });

  it("songs tile: last, a link with the address and the number; no songs leaves it out", () => {
    const withSongs = renderToStaticMarkup(
      createElement(CollectTiles, {
        id: "x",
        songs: { count: 7, href: "/songs?sport=football&season=1976-77#results" },
      }),
    );
    const tiles = withSongs.match(/<li class="[^"]*">[\s\S]*?<\/li>/g) ?? [];
    expect(tiles).toHaveLength(5);
    const last = tiles[4] as string;
    expect(last).toContain("שירי העונה");
    expect(last).toContain('href="/songs?sport=football&amp;season=1976-77#results"');
    expect(last.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "")).toBe(
      "שירי העונה 7 שירים",
    );
    expect(withSongs).not.toContain("פריטים"); // the total counts collectibles only
    const without = renderToStaticMarkup(createElement(CollectTiles, { id: "x" }));
    expect(without.match(/<li /g)).toHaveLength(4);
    const one = renderToStaticMarkup(
      createElement(CollectTiles, { id: "x", songs: { count: 1, href: "/s" } }),
    );
    const lastTile = (one.match(/<li class="[^"]*">[\s\S]*?<\/li>/g) ?? []).at(-1) ?? "";
    expect(lastTile.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "")).toBe(
      "שירי העונה 1 שיר",
    ); // the word stays for screen readers
  });
});
