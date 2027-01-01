import { describe, expect, it } from "vitest";
import { ticketsModel } from "./model";
import { filters, game, item, list } from "./tickets.fixtures";

const size = { width: 640, height: 400 };
const picturesOf = (id: number) => ({
  small: { src: `small-${id}`, ...size },
  large: { src: `large-${id}`, ...size },
});
const football = list(Array.from({ length: 70 }, (_, at) => item(at + 1)));
const basketball = list([item(100, { seasons: ["2011/12"] })], "basketball");
const model = (query: Record<string, string> = {}) =>
  ticketsModel([football, basketball], filters(query), picturesOf);

describe("ticketsModel", () => {
  it("draws football's shelves and their contents when nothing is filtered", () => {
    const found = model();
    expect(found.results).toBeNull();
    expect(found.toc.map((part) => part.id)).toEqual(["shelf-season"]);
    expect(found.shelves[0]?.all).toEqual({
      href: "/tickets?season=2004-05#results",
      label: "כל הכרטיסים (70)",
    });
    expect(found.shelves[0]?.tiles).toHaveLength(10);
    expect(found.counts.sport).toMatchObject({ football: 70, basketball: 1 });
  });

  it("shows twenty of the results, then forty more, under the heading's number", () => {
    const found = model({ season: "2004-05" });
    expect(found.results?.found).toBe("70 כרטיסים");
    expect(found.results?.tiles).toHaveLength(20);
    expect(found.results?.more).toEqual({
      left: 50,
      href: "/tickets?season=2004-05&show=60#results",
      focusId: "ticket-21",
    });
    expect(found.shelves).toEqual([]);
  });

  it("lists the branch's seasons and clubs, and drops what it does not have", () => {
    const found = model({ sport: "basketball", season: "2004-05", opponent: "99" });
    expect(found.seasons).toEqual([{ value: "2011-12", label: "2011/12" }]);
    expect(found.opponents[0]).toEqual({ value: "1", label: "הפועל חיפה" });
    expect(found.filters).toMatchObject({ season: null, opponent: null });
    expect(found.clearHref).toBe("/tickets?sport=basketball");
  });

  it("names only what the list holds", () => {
    const card = (id: number) => item(id, { kind: "season_card", games: [] });
    const said = (items: ReturnType<typeof item>[], query: Record<string, string>) => {
      const { results } = ticketsModel([list(items)], filters(query), picturesOf);
      return [results?.found, results?.moreWord];
    };
    const thirty = Array.from({ length: 30 }, (_, at) => card(at + 1));
    const season = { season: "2004-05" };
    expect(said(thirty, { kind: "card" })).toEqual(["30 מנויים", "עוד מנויים"]);
    expect(said([item(1), item(2)], season)).toEqual(["2 כרטיסים", "עוד כרטיסים"]);
    expect(said([item(1), card(2)], season)).toEqual(["2 כרטיסים ומנויים", "עוד כרטיסים ומנויים"]);
    expect(said([card(1)], season)[0]).toBe("מנוי אחד");
    const mixed = ticketsModel([list([...thirty, item(40)])], filters(), picturesOf);
    expect(mixed.shelves.map((shelf) => shelf.all?.label)).toEqual(["כל המנויים (30)"]);
  });

  it("shows on the finals shelf the final of a ticket's two games", () => {
    const games = [game(11), game(12, { final: true, opponent: "בני יהודה" })];
    const found = ticketsModel([list([item(1, { games })])], filters(), picturesOf);
    const finals = found.shelves.find((shelf) => shelf.key === "finals");
    expect(finals?.tiles[0]).toMatchObject({ name: "בני יהודה", href: "/football/games/12" });
  });

  it("finds nothing for a search with no answer", () => {
    expect(model({ q: "אין כזה" }).results).toMatchObject({ tiles: [], more: null });
  });

  it("picks an opponent by its ID", () => {
    const games = [game(1, { club_id: 2 })];
    const found = ticketsModel(
      [list([item(1, { games }), item(2)])],
      filters({ opponent: "2" }),
      picturesOf,
    );
    expect(found.results?.tiles.map((tile) => tile.id)).toEqual([1]);
  });
});

describe("the viewer's lists", () => {
  it("is whole with every item shown, and partial when some are not", () => {
    const whole = ticketsModel(
      [list([item(1), item(2)])],
      filters({ season: "2004-05" }),
      picturesOf,
    );
    expect(whole.viewer.results).toMatchObject({ partial: false });
    expect(whole.results?.tiles.map((tile) => tile.view)).toEqual(["results:0", "results:1"]);
    expect(model({ season: "2004-05" }).viewer.results).toMatchObject({ partial: true });
  });

  it("leaves out an item with no picture, whose tile keeps its link", () => {
    const some = ticketsModel(
      [list([item(1), item(2), item(3)])],
      filters({ season: "2004-05" }),
      (id) => (id === 2 ? null : picturesOf(id)),
    );
    expect(some.viewer.results?.pictures).toHaveLength(2);
    expect(some.viewer.results?.partial).toBe(true);
    const views = some.results?.tiles.map((tile) => tile.view);
    expect(views?.filter(Boolean)).toEqual(["results:0", "results:1"]);
  });

  it("has a list for each shelf", () => {
    const found = model();
    expect(Object.keys(found.viewer)).toEqual(found.shelves.map((shelf) => shelf.key));
    expect(found.viewer.season).toMatchObject({ partial: true });
    expect(found.viewer.season?.pictures).toHaveLength(10);
  });
});
