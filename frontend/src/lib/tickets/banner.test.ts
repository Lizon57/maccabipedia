import { describe, expect, it } from "vitest";
import { bannerSlides } from "./banner";
import { item, rows } from "./tickets.fixtures";

describe("bannerSlides", () => {
  it("counts football's tickets and cards, from the oldest day to the newest full season", () => {
    const found = rows([
      ...[1, 2, 3, 4, 5].map((id) => item(id)),
      item(6, { played_on: "1935-03-02", seasons: ["1934/35"] }),
      item(7, { kind: "season_card", played_on: null, games: [] }),
    ]);
    const [slide] = bannerSlides([...found, ...rows([item(8)], "basketball")], "football");
    expect(slide).toMatchObject({
      text: "6 כרטיסי משחק ומנוי אחד בכדורגל, מ־1935 ועד היום.",
      button: "לכרטיסי עונת 2004/05",
      href: "/tickets?season=2004-05#results",
    });
  });

  it("leads to all the tickets with no full season, and says no year with no day", () => {
    const [slide] = bannerSlides(rows([item(1, { played_on: null, games: [] })]), "football");
    expect(slide).toMatchObject({
      text: "כרטיס משחק אחד בכדורגל.",
      href: "/tickets?kind=ticket#results",
    });
  });

  it("speaks of the chosen branch, and names no cards where there are none", () => {
    const basketball = rows([item(2, { played_on: "2011-10-01" })], "basketball");
    expect(bannerSlides([...rows([item(1)]), ...basketball], "basketball")[0]).toMatchObject({
      text: "כרטיס משחק אחד בכדורסל, מ־2011 ועד היום.",
      href: "/tickets?sport=basketball&kind=ticket#results",
    });
  });
});
