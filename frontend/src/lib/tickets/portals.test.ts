import { describe, expect, it } from "vitest";
import { bannerSlides } from "./banner";
import { parseFilters } from "./filters";
import { ticketsModel } from "./model";
import { PORTALS } from "./portals";
import { buildShelves } from "./shelves";
import { item, list, rows } from "./tickets.fixtures";

const poster = (id: number, over: Parameters<typeof item>[1] = {}) =>
  item(id, { kind: "poster", ...over });
const none = () => null;
const { kinds } = PORTALS.posters;

describe("the posters portal (T193)", () => {
  it("names posters, in the feminine", () => {
    const said = (count: number) => {
      const items = Array.from({ length: count }, (_, at) => poster(at + 1));
      const asked = parseFilters({ season: "2004-05" }, kinds);
      const { results } = ticketsModel([list(items)], asked, none, "posters");
      return [results?.found, results?.moreWord];
    };
    expect(said(1)[0]).toBe("כרזה אחת");
    expect(said(2)).toEqual(["2 כרזות", "עוד כרזות"]);
    const shelves = ticketsModel([list([poster(1)])], parseFilters({}, kinds), none, "posters");
    expect(shelves.shelves.map((shelf) => shelf.title)).toEqual(["הכרזות הראשונות"]);
  });

  it("has no kind to filter by", () => {
    expect(parseFilters({ kind: "card" }, kinds).kind).toBeNull();
  });

  it("shelves the ten oldest, the oldest first, with no 'all' link", () => {
    const items = Array.from({ length: 12 }, (_, at) => poster(12 - at));
    const shelves = buildShelves(rows(items), [], "posters");
    const oldest = shelves.find((shelf) => shelf.key === "oldest");
    expect(oldest?.title).toBe("הכרזות הראשונות");
    expect(oldest?.items.map((row) => row.wiki_page_id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(oldest?.all).toBeNull();
    const season = shelves.find((shelf) => shelf.key === "season");
    expect(season?.all).toMatchObject({ count: 12, cards: 0 });
  });

  it("says the branch's years, not 'until today'", () => {
    const found = rows([
      ...[1, 2, 3, 4, 5].map((id) => poster(id, { played_on: "2006-01-01" })),
      poster(6, { played_on: "1927-03-02" }),
    ]);
    expect(bannerSlides(found, "football", "posters")[0]).toMatchObject({
      title: "הכרזה על הקיר",
      text: "6 כרזות בכדורגל, מ־1927 עד 2006.",
      button: "לכרזות עונת 2004/05",
      href: "/posters?season=2004-05#results",
    });
  });

  it("draws no button with no full season", () => {
    const [slide] = bannerSlides(
      rows([poster(1, { played_on: "1977-01-20" })], "volleyball"),
      "volleyball",
      "posters",
    );
    expect(slide).toMatchObject({
      text: "כרזה אחת בכדורעף, מ־1977.",
      button: null,
      href: "/posters?sport=volleyball",
    });
  });
});
