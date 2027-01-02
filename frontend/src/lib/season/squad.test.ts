import { describe, expect, it } from "vitest";
import type { Sport } from "../api/types";
import { playerHref } from "../routes";
import { squadModel } from "./squad";
import { coach, emptySquad, player, seasonWith } from "./squad.fixtures";

const rowsOf = (model: ReturnType<typeof squadModel>) => model?.rows ?? [];

describe("squadModel: sections", () => {
  it("has no section with neither players nor staff", () => {
    expect(squadModel(seasonWith("football", {}))).toBeNull();
    expect(squadModel(seasonWith("football", emptySquad()))).toBeNull();
  });
  it("shows only the staff card when there are no lineups", () => {
    const model = squadModel(seasonWith("football", { coaches: [coach({})] }));
    expect(model?.rows).toEqual([]);
    expect(model?.staff?.coaches).toHaveLength(1);
    expect(model?.legend).toEqual([]);
  });
  it("shows no staff card without a coach or staff", () => {
    const model = squadModel(seasonWith("football", { players: [player({})] }));
    expect(model?.staff).toBeNull();
    expect(model?.rows).toHaveLength(1);
  });
  it("drops a placeholder player", () => {
    const stand = player({});
    stand.person.placeholder = true;
    expect(squadModel(seasonWith("football", { players: [stand] }))).toBeNull();
  });
  it("notes partial lineups only when there are players", () => {
    const some = squadModel(
      seasonWith("football", { players: [player({})], lineups_partial: true }),
    );
    expect(some?.partialNote).toBe("לפי ההרכבים הידועים");
    const staffOnly = squadModel(
      seasonWith("football", { coaches: [coach({})], lineups_partial: true }),
    );
    expect(staffOnly?.partialNote).toBeNull();
    const whole = squadModel(seasonWith("football", { players: [player({})] }));
    expect(whole?.partialNote).toBeNull();
  });
});

describe("squadModel: positions", () => {
  it("groups by position in the sport's order, no position last", () => {
    const rows = rowsOf(
      squadModel(
        seasonWith("volleyball", {
          players: [
            player({ position: "opposite" }),
            player({ position: null }),
            player({ position: "libero" }),
            player({ position: "setter" }),
          ],
        }),
      ),
    );
    expect(rows.map((r) => r.title)).toEqual(["ליברו", "מוסרים", "מצליבים", "ללא עמדה"]);
  });
  it("has one row 'שחקנים' when nobody has a position", () => {
    const rows = rowsOf(
      squadModel(seasonWith("football", { players: [player({}), player({}), player({})] })),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.title).toBe("שחקנים");
    expect(rows[0]?.count).toEqual({ full: "3 שחקנים", short: "3" });
  });
  it("puts a position of another sport with the unpositioned", () => {
    const rows = rowsOf(
      squadModel(
        seasonWith("football", {
          players: [player({ position: "goalkeeper" }), player({ position: "libero" })],
        }),
      ),
    );
    expect(rows.map((r) => r.title)).toEqual(["שוערים", "ללא עמדה"]);
  });
});

describe("squadModel: cards", () => {
  const first = (
    over: Parameters<typeof player>[0],
    sport: "football" | "basketball" = "football",
  ) =>
    rowsOf(
      squadModel(seasonWith(sport, { players: [player({ position: "attacker", ...over })] })),
    )[0]?.cards[0];

  it("writes games, goals and clean sheets with one in words and zero left out", () => {
    const card = first({ games: 46, scored: 17, clean_sheets: 16 });
    expect(card?.games).toEqual({ full: "46 משחקים", short: "46 מש׳" });
    expect(card?.scored).toBe("17 שערים");
    expect(card?.clean).toEqual({ full: "16 רשתות נקיות", short: "16 ללא ספיגה" });
    expect(first({ games: 1, scored: 1 })?.scored).toBe("שער אחד");
    expect(first({ games: 1, scored: 1 })?.games.full).toBe("משחק אחד");
    expect(first({ games: 5, scored: 0 })?.scored).toBeNull();
    expect(first({ games: 5, clean_sheets: 0 })?.clean).toBeNull();
  });
  it("writes points for basketball and volleyball", () => {
    expect(first({ games: 52, scored: 1022 }, "basketball")?.scored).toBe("1,022 נקודות");
    expect(first({ games: 2, scored: 1 }, "basketball")?.scored).toBe("נקודה אחת");
  });
  it("shows no points when they are unknown all season", () => {
    const model = squadModel(
      seasonWith("volleyball", {
        players: [player({ games: 20, scored: null }), player({ games: 18, scored: null })],
      }),
    );
    expect(model?.rows[0]?.cards.map((c) => c.scored)).toEqual([null, null]);
    expect(model?.legend).toEqual([]);
  });
  it("shows only 'לא שיחק' for a player who never played", () => {
    const card = first({ games: 0, scored: 3 });
    expect(card?.games.full).toBe("לא שיחק");
    expect(card?.scored).toBeNull();
  });
  it("keeps number 0 and no number (no badge)", () => {
    expect(first({ number: 0 })?.number).toBe(0);
    expect(first({ number: null })?.number).toBeNull();
  });
  it("lists icons in the legend's order", () => {
    const card = first({ foreign: true, captain: true, home_player: true });
    expect(card?.icons).toEqual(["captain", "home", "foreign"]);
  });
});

describe("squadModel: few games", () => {
  const rowOf = (
    players: ReturnType<typeof player>[],
    sport: "football" | "basketball" = "football",
  ) => rowsOf(squadModel(seasonWith(sport, { players })))[0];

  it("folds two or more players with up to 3 games when others have more", () => {
    const row = rowOf([
      player({ name: "ארבעים", games: 40, position: "attacker" }),
      player({ name: "שלושה", games: 3, number: 35, position: "attacker" }),
      player({ name: "אחד", games: 1, number: 26, scored: 1, position: "attacker" }),
    ]);
    expect(row?.cards.map((c) => c.name)).toEqual(["ארבעים"]);
    expect(row?.few?.prefix).toBe("עד 3 משחקים");
    expect(row?.few?.items).toEqual([
      { id: expect.any(Number), number: 35, name: "שלושה", href: null, origin: null, note: null },
      {
        id: expect.any(Number),
        number: 26,
        name: "אחד",
        href: null,
        origin: null,
        note: "שער אחד",
      },
    ]);
  });
  it("never shows a player as a card and in the line", () => {
    const row = rowOf([
      player({ games: 40 }),
      player({ games: 2 }),
      player({ games: 1 }),
      player({ games: 0 }),
    ]);
    const names = [
      ...(row?.cards.map((c) => c.name) ?? []),
      ...(row?.few?.items.map((i) => i.name) ?? []),
    ];
    expect(new Set(names).size).toBe(4);
    expect(row?.few?.items).toHaveLength(3);
  });
  it("does not fold one player, or when nobody has more", () => {
    expect(rowOf([player({ games: 40 }), player({ games: 2 })])?.few).toBeNull();
    expect(rowOf([player({ games: 3 }), player({ games: 2 })])?.few).toBeNull();
  });
  it("keeps the top scorer as a card", () => {
    const row = rowOf([
      player({ games: 40 }),
      player({ games: 2, scored: 9, top_scorer: true }),
      player({ games: 1 }),
      player({ games: 2 }),
    ]);
    expect(row?.cards.filter((c) => c.topScorer)).toHaveLength(1);
    expect(row?.few?.items).toHaveLength(2);
  });
  it("writes a point note in basketball", () => {
    const row = rowOf(
      [player({ games: 40 }), player({ games: 2, scored: 1 }), player({ games: 1, scored: 6 })],
      "basketball",
    );
    expect(row?.few?.items.map((i) => i.note)).toEqual(["נקודה אחת", "6 נקודות"]);
  });
});

describe("squadModel: legend", () => {
  it("lists only what the season shows, with the top scorer last", () => {
    const model = squadModel(
      seasonWith("basketball", {
        players: [
          player({ games: 30, naturalized: true }),
          player({ games: 29, foreign: true, scored: 500, top_scorer: true }),
        ],
      }),
    );
    expect(model?.legend.map((l) => l.label)).toEqual(["מתאזרח", "שחקן זר", "מלך הסלים"]);
    expect(model?.topScorerLabel).toBe("מלך הסלים");
  });
  it("marks every tied top scorer and names the sport's word", () => {
    const model = squadModel(
      seasonWith("volleyball", {
        players: [
          player({ games: 30, scored: 100, top_scorer: true }),
          player({ games: 29, scored: 100, top_scorer: true }),
          player({ games: 28, scored: 90 }),
        ],
      }),
    );
    expect(model?.rows[0]?.cards.map((c) => c.topScorer)).toEqual([true, true, false]);
    expect(model?.legend.at(-1)?.label).toBe("מלך הנקודות");
  });
  it("is empty when no icon or top scorer shows", () => {
    expect(squadModel(seasonWith("football", { players: [player({})] }))?.legend).toEqual([]);
  });
});

describe("squadModel: staff card", () => {
  const dates = { first_game: "2021-07-22", last_game: "2021-10-25" };

  it("writes a coach's role line and record, with the phone form", () => {
    const model = squadModel(
      seasonWith("football", {
        coaches: [
          coach({ name: "א", ...dates }),
          coach({
            name: "ב",
            first_game: "2021-10-30",
            last_game: "2021-12-13",
            games: 9,
            wins: 5,
            draws: 3,
            losses: 1,
          }),
        ],
      }),
    );
    const [one, two] = model?.staff?.coaches ?? [];
    expect(one?.role).toEqual({
      full: "מאמן · 22.07.2021 עד 25.10.2021",
      short: "מאמן · 07.2021 עד 10.2021",
    });
    expect(one?.record).toBe("18 משחקים: 8 ניצחונות · 4 תיקו · 6 הפסדים");
    expect(two?.role.short).toBe("מאמן · 10.2021 עד 12.2021");
    expect(two?.record).toBe("9 משחקים: 5 ניצחונות · 3 תיקו · הפסד אחד");
    expect(model?.staff?.form).toBe("multi");
  });
  it("leaves out draws outside football", () => {
    const model = squadModel(
      seasonWith("basketball", { coaches: [coach({ games: 79, wins: 54, draws: 0, losses: 25 })] }),
    );
    expect(model?.staff?.coaches[0]?.record).toBe("79 משחקים: 54 ניצחונות · 25 הפסדים");
  });
  it("shows a lone coach as just 'מאמן' on a phone", () => {
    const model = squadModel(seasonWith("volleyball", { coaches: [coach({})] }));
    expect(model?.staff?.coaches[0]?.role.short).toBe("מאמן");
    expect(model?.staff?.form).toBe("solo");
  });
  it("writes one date for a coach with one game day and one month for one month", () => {
    const model = squadModel(
      seasonWith("football", {
        coaches: [
          coach({
            first_game: "2022-05-01",
            last_game: "2022-05-01",
            games: 1,
            wins: 1,
            draws: 0,
            losses: 0,
          }),
          coach({ first_game: "2022-05-02", last_game: "2022-05-20" }),
        ],
      }),
    );
    const [a, b] = model?.staff?.coaches ?? [];
    expect(a?.role.full).toBe("מאמן · 01.05.2022");
    expect(a?.record).toBe("משחק אחד: ניצחון אחד · 0 תיקו · 0 הפסדים");
    expect(b?.role.short).toBe("מאמן · 05.2022");
  });
  it("picks the form from the coaches and the roles", () => {
    const staff = [{ name: "ג", role: "יושב ראש" }];
    const form = (coaches: ReturnType<typeof coach>[], withStaff: boolean) =>
      squadModel(seasonWith("volleyball", { coaches, staff: withStaff ? staff : [] }))?.staff?.form;
    expect(form([coach({})], true)).toBe("coach-roles");
    expect(form([coach({}), coach({})], true)).toBe("multi-roles");
    expect(form([], true)).toBe("multi-roles");
  });
  it("hides a placeholder coach's name", () => {
    const c = coach({});
    c.person.placeholder = true;
    expect(
      squadModel(seasonWith("football", { coaches: [c] }))?.staff?.coaches[0]?.name,
    ).toBeNull();
  });
});

describe("squadModel: few games, never played", () => {
  it("says 'לא שיחק' in brackets for a listed player with no game", () => {
    const row = rowsOf(
      squadModel(
        seasonWith("football", {
          players: [
            player({ games: 40, position: "attacker" }),
            player({ games: 0, number: 33, name: "אור יצחק", position: "attacker", scored: 4 }),
            player({ games: 2, number: 17, scored: 1, position: "attacker" }),
          ],
        }),
      ),
    )[0];
    expect(row?.few?.items.map((i) => i.note)).toEqual(["לא שיחק", "שער אחד"]);
  });
});

describe("squadModel: keys", () => {
  it("keeps keys unique for a person listed twice with the same role", () => {
    const model = squadModel(
      seasonWith("volleyball", {
        staff: [
          { name: "א", role: "מאמן כושר" },
          { name: "א", role: "מאמן כושר" },
          { name: "א", role: null },
        ],
      }),
    );
    const keys = model?.staff?.staff.map((s) => s.key) ?? [];
    expect(new Set(keys).size).toBe(3);
  });
  it("keeps coach keys unique for two stints of one person", () => {
    const a = coach({ first_game: "2021-01-01", last_game: "2021-02-01" });
    const b = { ...a, first_game: "2021-05-01", last_game: "2021-06-01" };
    const model = squadModel(seasonWith("football", { coaches: [a, b] }));
    expect(new Set(model?.staff?.coaches.map((c) => c.key)).size).toBe(2);
  });
});

describe("squadModel: countText", () => {
  it("is the number of players, in words", () => {
    const players = [player({}), player({}), player({})];
    expect(squadModel(seasonWith("football", { players }))?.countText).toBe("3 שחקנים");
  });
  it("says one player in words", () => {
    expect(squadModel(seasonWith("football", { players: [player({})] }))?.countText).toBe(
      "שחקן אחד",
    );
  });
  it("is the sum of the position rows", () => {
    const players = [
      player({ position: "goalkeeper" }),
      player({ position: "defender" }),
      player({ position: "defender" }),
      player({ position: null }),
    ];
    const model = squadModel(seasonWith("football", { players }));
    expect(model?.rows.length).toBeGreaterThan(1);
    expect(model?.countText).toBe("4 שחקנים");
  });
  it("is null for staff only", () => {
    expect(squadModel(seasonWith("football", { coaches: [coach({})] }))?.countText).toBeNull();
  });
});

describe("squadModel: links to player pages", () => {
  it("gives a card and a few-games item the address playerHref gives, null for no page", () => {
    const top = player({ position: "attacker", games: 40 });
    const few = player({ position: "attacker", games: 2 });
    const none = player({ position: "attacker", games: 1 });
    top.person.has_page = true;
    few.person.has_page = true;
    const row = squadModel(seasonWith("football", { players: [top, few, none] }))?.rows[0];
    expect(row?.cards[0]?.href).toBe(playerHref(top.person));
    expect(row?.few?.items.map((item) => item.href)).toEqual([playerHref(few.person), null]);
  });
});

describe("squadModel: unknown goals of old seasons (T32)", () => {
  it("stars a count with a game missing and notes it once", () => {
    const model = squadModel(
      seasonWith("football", {
        players: [player({ scored: 3, scored_partial: true }), player({ scored: 5 })],
      }),
    );
    const cards = rowsOf(model).flatMap((row) => row.cards);
    expect(cards.map((c) => c.scored)).toEqual(["3 שערים*", "5 שערים"]);
    expect(model?.starNote).not.toBeNull();
    expect(squadModel(seasonWith("football", { players: [player({ scored: 5 })] }))?.starNote).toBe(
      null,
    );
  });
  it("stars points too, and the note says points, not goals (T73)", () => {
    for (const sport of ["volleyball", "basketball"] as const) {
      const model = squadModel(
        seasonWith(sport, {
          players: [player({ scored: 85, scored_partial: true }), player({ scored: 20 })],
        }),
      );
      expect(rowsOf(model).flatMap((row) => row.cards.map((c) => c.scored))).toEqual([
        "85 נקודות*",
        "20 נקודות",
      ]);
      expect(model?.starNote).toBe(
        "* בחלק מהמשחקים של השחקן לא נרשמו כל הנקודות, והמספר הוא של מה שנרשם.",
      );
    }
  });
  it("says there is not enough data when the season names no top scorer", () => {
    const players = [player({ scored: 3 })];
    const not = squadModel(seasonWith("football", { players, scorers_ranked: false }));
    expect(not?.topScorerNote).toBe("אין מספיק נתונים כדי לקבוע את מלך השערים.");
    expect(squadModel(seasonWith("football", { players }))?.topScorerNote).toBeNull();
  });
});

describe("squadModel: the star note needs a star on the page (T32)", () => {
  it("says nothing for a partial player whose shown count is 0 or unknown", () => {
    const players = [
      player({ scored: 0, scored_partial: true }),
      player({ scored: null, scored_partial: true }),
    ];
    expect(squadModel(seasonWith("football", { players }))?.starNote).toBeNull();
  });
});

describe("the height on a card (T82)", () => {
  const cards = (sport: Sport, height_cm: number | null) =>
    squadModel(seasonWith(sport, { players: [player({ height_cm })] }))?.rows[0]?.cards;

  it("is written in metres in basketball and volleyball", () => {
    for (const sport of ["basketball", "volleyball"] as const) {
      expect(cards(sport, 205)?.[0]?.height).toEqual({ value: "2.05", unit: "מ׳" });
    }
  });

  it("is left out when unknown, and in football", () => {
    expect(cards("basketball", null)?.[0]?.height).toBeNull();
    expect(cards("football", 180)?.[0]?.height).toBeNull();
  });
});
