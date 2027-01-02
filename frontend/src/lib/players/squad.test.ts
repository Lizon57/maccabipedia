import { describe, expect, it } from "vitest";
import type { CurrentSquad } from "../api/types";
import { photoOf } from "../player/photos";
import photos from "../player/photos.json";
import { squadMember } from "./players.fixtures";
import { squadModel } from "./squad";

const squad = (players: CurrentSquad["players"]): CurrentSquad => ({
  sport: "football",
  season: { id: 1, label: "2026/27", slug: "2026-27", start_year: 2026 },
  coach: { id: 3, name: "מאמן", placeholder: false, has_page: false },
  players,
});

describe("squadModel", () => {
  it("groups by position in the sport's order, the unplaced last", () => {
    const view = squadModel(
      squad([
        squadMember({ position: null }),
        squadMember({ position: "attacker" }),
        squadMember({ position: "goalkeeper" }),
      ]),
      "2026-12-27",
    );
    expect(view.groups.map((group) => group.title)).toEqual(["שוערים", "התקפה", "ללא עמדה"]);
  });

  it("counts the age on the given day, and none from a year alone", () => {
    const [known, year] =
      squadModel(
        squad([
          squadMember({ birth_date: "2000-12-28" }),
          squadMember({ birth_date: "2000", player_id: 8 }),
        ]),
        "2026-12-27",
      ).groups[0]?.cards ?? [];
    expect(known?.age).toBe("בן 25");
    expect(known?.height?.value).toBe("1.80");
    expect(year?.age).toBeNull();
  });

  it("gives one icon, and the legend the ones on screen", () => {
    const view = squadModel(
      squad([squadMember({ origin: "home" }), squadMember({ origin: "foreign", player_id: 8 })]),
      "2026-12-27",
    );
    expect(view.groups[0]?.cards.map((card) => card.icon)).toEqual(["home", "foreign"]);
    expect(view.icons).toEqual(["home", "foreign"]);
  });

  it("keeps a name with no page and no number as it is, with no link", () => {
    const card = squadModel(
      squad([squadMember({ player_id: null, number: null, name: "עידן טראו" })]),
      "2026-12-27",
    ).groups[0]?.cards[0];
    expect([card?.name, card?.href, card?.number, card?.photo]).toEqual([
      "עידן טראו",
      null,
      null,
      null,
    ]);
  });

  it("gives the photo we hold, and none for a player with no photo", () => {
    const held = Number(Object.keys(photos)[0]);
    const cards = squadModel(
      squad([squadMember({ player_id: held }), squadMember({ player_id: 7 })]),
      "2026-12-27",
    ).groups[0]?.cards;
    expect(cards?.map((card) => card.photo)).toEqual([photoOf(held), null]);
    expect(cards?.[0]?.photo?.src).toContain("/players/profiles/");
  });

  const three = squad([
    squadMember({ player_id: 1, name: "א", games: 3, origin: "home" }),
    squadMember({ player_id: 2, name: "ב", games: 463, origin: "foreign" }),
    squadMember({ player_id: 3, name: "ג", games: 90, position: "goalkeeper" }),
  ]);
  const cardsOf = (view: ReturnType<typeof squadModel>) =>
    view.groups.map((group) => [group.title, group.cards.map((card) => card.name)]);

  it("orders by games inside each position, the games in the height's place", () => {
    const view = squadModel(three, "2026-12-27", { origin: null, squadSort: "games" });
    expect(cardsOf(view)).toEqual([
      ["שוערים", ["ג"]],
      ["התקפה", ["ב", "א"]],
    ]);
    const card = view.groups[1]?.cards[0];
    expect([card?.games, card?.height]).toEqual(["463 משחקים", null]);
    expect(card?.age).not.toBeNull();
  });

  it("filters by origin: an empty position goes, each choice says how many", () => {
    const view = squadModel(three, "2026-12-27", { origin: "home", squadSort: "position" });
    expect(cardsOf(view)).toEqual([["התקפה", ["א"]]]);
    const [origins, order] = view.drops;
    expect(origins?.choices.map((choice) => [choice.count, choice.empty])).toEqual([
      ["1", false],
      ["1", false],
      ["0", true],
    ]);
    expect(order?.choices.map((choice) => choice.value)).toEqual(["", "games"]);
  });

  it("has no group when the filter leaves nobody, and the address without it", () => {
    const view = squadModel(three, "2026-12-27", { origin: "naturalized", squadSort: "games" });
    expect(view.groups).toEqual([]);
    expect(view.clearHref).toBe("/players?sort=games#results");
  });
});
