import { describe, expect, it } from "vitest";
import type { PlayerTitles } from "./api/types";
import { NO_LEADER_FILTERS } from "./player-filters";
import { titledModel } from "./titled-players";

const answer = (more: Partial<PlayerTitles> = {}): PlayerTitles => ({
  sport: "football",
  count: 2,
  cups: ["plate", "super_cup"],
  decades: [2010, 1990],
  players: [
    {
      id: 5,
      name: "שחקן א",
      first_year: 2014,
      last_year: 2026,
      current: true,
      titles: 9,
      cups: [
        { cup: "plate", count: 5 },
        { cup: "super_cup", count: 4 },
      ],
    },
    {
      id: 6,
      name: "שחקן ב",
      first_year: 1999,
      last_year: 1999,
      current: false,
      titles: 1,
      cups: [{ cup: "plate", count: 1 }],
    },
  ],
  ...more,
});

describe("titledModel", () => {
  it("says each player's years and his titles by the cup's name", () => {
    const model = titledModel(answer());
    expect(model?.rows.map((row) => [row.href, row.titles, row.years.text])).toEqual([
      ["/players/5", "9", "2014–היום"],
      ["/players/6", "1", "1999"],
    ]);
    expect(model?.rows[0]?.cups.map((cup) => `${cup.count} ${cup.name}`)).toEqual([
      "5 אליפות",
      "4 אלוף האלופים",
    ]);
  });

  it("puts one title and one other cup in the singular", () => {
    const players = answer().players.map((player) => ({
      ...player,
      titles: player.id === 6 ? 1 : 9,
      cups: [{ cup: "other" as const, count: player.id === 6 ? 1 : 9 }],
    }));
    const rows = titledModel(answer({ players }))?.rows ?? [];
    expect(rows.map((row) => `${row.titles} ${row.word}: ${row.cups[0]?.name}`)).toEqual([
      "9 תארים: גביעים נוספים",
      "1 תואר: גביע נוסף",
    ]);
  });

  it("calls the super cup by the branch's name", () => {
    const model = titledModel(answer({ sport: "basketball" }));
    expect(model?.cups.map((cup) => cup.name)).toEqual(["אליפות", "סופרקאפ"]);
  });

  it("asks for everyone only when the answer is not everyone", () => {
    expect(titledModel(answer())?.fullList).toBeNull();
    expect(titledModel(answer({ count: 409 }))?.fullList).toBe(
      "/api/sports/football/players/titles/all",
    );
  });

  it("is no block when nobody has a title", () => {
    expect(titledModel(answer({ count: 0, players: [], cups: [] }))).toBeNull();
  });

  it("stays, with words and a way back, when the filters leave nobody", () => {
    const model = titledModel(
      answer({ count: 0, players: [] }),
      { ...NO_LEADER_FILTERS, origin: "foreign" },
      { drops: [], clearHref: "/players?tab=leaders", clearInRow: false },
    );
    expect(model).toMatchObject({
      countText: "",
      rows: [],
      fullList: null,
      empty: "לא נמצאו שחקנים",
      clearHref: "/players?tab=leaders",
    });
  });

  it("says which title it ranks by, and asks for everyone with the same filters", () => {
    const filters = { ...NO_LEADER_FILTERS, cup: "plate" as const, when: 1990 };
    const model = titledModel(answer({ count: 312 }), filters);
    expect(model?.countText).toBe("312 שחקנים זכו באליפות");
    expect(model?.fullList).toBe("/api/sports/football/players/titles/all?when=1990&cup=plate");
    // another choice is another list to keep; the section stays the same
    expect(model?.listKey).not.toBe(titledModel(answer())?.listKey);
    expect(model?.id).toBe("titled-football");
  });
});
