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
      squad([
        squadMember({ home_player: true, foreign: true }),
        squadMember({ foreign: true, player_id: 8 }),
      ]),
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
});
