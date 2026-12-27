import { describe, expect, it } from "vitest";
import type { Leaders } from "./api/types";
import { fullRows, leadersModel, ranksOf, rowsOf } from "./leaders";

type Rows = [number, number][];

function list(
  stat: Leaders["kinds"][number]["lists"][number]["stat"],
  recorded: number,
  rows: Rows,
  count = rows.length,
) {
  return {
    stat,
    recorded,
    ranked: true,
    count,
    rows: rows.map(([person_id, value]) => ({ person_id, value })),
  };
}

const PEOPLE = [1, 2, 3, 4, 5, 6].map((id) => ({
  id,
  name: `שחקן ${id}`,
  placeholder: false,
  has_page: id !== 2,
}));

function football(kinds: Leaders["kinds"]): Leaders {
  return { people: PEOPLE, kinds };
}

const TIES: Rows = [
  [1, 9],
  [2, 7],
  [3, 5],
  [4, 5],
  [5, 5],
  [6, 2],
];

describe("ranksOf", () => {
  it("gives ties one place and skips the places after them", () => {
    expect(ranksOf([9, 7, 5, 5, 5, 2])).toEqual([1, 2, 3, 3, 3, 6]);
    expect(ranksOf([4, 4, 1])).toEqual([1, 1, 3]);
    expect(ranksOf([])).toEqual([]);
  });
});

describe("leadersModel", () => {
  it("gives the address of the whole list only when the rows are the first of more", () => {
    const address = (kind: string, stat: string) => `/api/${kind}/${stat}`;
    const cut = { kind: "all" as const, games: 3, lists: [list("appearances", 3, TIES, 492)] };
    const card = leadersModel(football([cut]), "football", "x", address)?.kinds[0]?.cards[0];
    expect(card?.countText).toBe("492 שחקנים"); // the true count, not the 6 rows sent
    expect(card?.rows).toHaveLength(6);
    expect(card?.fullList).toBe("/api/all/appearances");
    const whole = { ...cut, lists: [list("appearances", 3, TIES)] };
    const full = leadersModel(football([whole]), "football", "x", address)?.kinds[0]?.cards[0];
    expect(full?.fullList).toBeNull();
    // the season page gives no address
    expect(leadersModel(football([cut]), "football", "x")?.kinds[0]?.cards[0]?.fullList).toBeNull();
  });

  it("draws the whole list's answer as a card, a row keyed by the player's address", () => {
    const answer = { people: PEOPLE, list: list("appearances", 3, TIES) };
    const rows = rowsOf(fullRows(answer));
    expect(rows.map((row) => row.place)).toEqual([1, 2, 3, 3, 3, 6]);
    expect(rows[0]).toMatchObject({ key: "/players/1", name: "שחקן 1", value: 9 });
    expect(rows[1]?.key).toBe("1.שחקן 2"); // no page: by place in the list and name
  });

  const all = {
    kind: "all" as const,
    games: 10,
    lists: [
      list("appearances", 10, TIES),
      list("goals", 4, [[1, 3]]),
      list("assists", 0, []),
      list("yellow", 10, []),
    ],
  };
  const league = { ...all, kind: "league" as const, games: 8 };
  const cup = { kind: "cup" as const, games: 2, lists: all.lists.map((l) => list(l.stat, 0, [])) };

  it("is null with no data, or when no list of 'all' has a row", () => {
    expect(leadersModel(null, "football", "leaders")).toBeNull();
    const empty = { ...all, lists: [list("goals", 0, [])] };
    expect(leadersModel(football([empty]), "football", "leaders")).toBeNull();
  });

  it("ranks with ties, marks every row of place 1, links only players with a page", () => {
    const model = leadersModel(football([all, league, cup]), "football", "leaders");
    const card = model?.kinds[0]?.cards[0];
    const rows = card === undefined ? [] : rowsOf(card);
    expect(rows.map((row) => row.place)).toEqual([1, 2, 3, 3, 3, 6]);
    expect(rows.map((row) => row.first)).toEqual([true, false, false, false, false, false]);
    expect(rows[1]?.href).toBeNull(); // person 2 has no page
    expect(rows[0]?.href).toBe("/players/1");
    expect(rows[0]?.name).toBe("שחקן 1");
    // one list of people for every card, not a copy in each
    expect(model?.kinds[0]?.cards[0]?.people).toBe(model?.kinds[1]?.cards[0]?.people);
    expect(card?.countText).toBe("6 שחקנים");
  });

  it("leaves out an unrecorded list with a note, and a recorded list nobody scored in silently", () => {
    const model = leadersModel(football([all, league, cup]), "football", "leaders");
    const first = model?.kinds[0];
    expect(first?.cards.map((card) => card.stat)).toEqual(["appearances", "goals"]);
    expect(first?.missing).toBe("במסגרת הזו אין נתונים על בישולים.");
    // the cup tab has no card at all: only the note
    const last = model?.kinds[2];
    expect(last?.cards).toEqual([]);
    expect(last?.missing).toBe("במסגרת הזו אין נתונים על הופעות, שערים, בישולים, צהובים.");
  });

  it("says how many games a partly recorded list covers", () => {
    const model = leadersModel(football([all, league, cup]), "football", "leaders");
    const [appearances, goals] = model?.kinds[0]?.cards ?? [];
    expect(appearances?.partial).toBeNull();
    expect(goals?.partial).toBe("לפי 4 משחקים מתוך 10");
    const one = leadersModel(
      football([{ ...all, lists: [list("goals", 1, [[1, 3]])] }, league]),
      "football",
      "leaders",
    );
    expect(one?.kinds[0]?.cards[0]?.partial).toBe("לפי משחק אחד מתוך 10");
  });

  it("has tabs when there are two kinds, and none when one kind repeats 'all'", () => {
    expect(leadersModel(football([all, league, cup]), "football", "leaders")?.tabs).toBe(true);
    const same = { ...league, games: 10 };
    const single = leadersModel(football([all, same]), "football", "leaders");
    expect(single?.tabs).toBe(false);
    expect(single?.kinds.map((k) => k.kind)).toEqual(["all"]);
    // one kind and a super cup (fewer games than all): the tab stays
    expect(leadersModel(football([all, league]), "football", "leaders")?.tabs).toBe(true);
    expect(leadersModel(football([all]), "football", "leaders")?.tabs).toBe(false);
  });

  it("builds panel ids from the prefix, and sport words", () => {
    const model = leadersModel(football([all, league]), "basketball", "leaders");
    expect(model?.kinds.map((k) => k.panelId)).toEqual(["leaders-all", "leaders-league"]);
    const assists = leadersModel(
      football([{ ...all, lists: [list("assists", 10, [[1, 3]])] }]),
      "basketball",
      "x",
    );
    expect(assists?.kinds[0]?.cards[0]?.title).toBe("אסיסטים");
    expect(leadersModel(football([all]), "volleyball", "x")?.narrow).toBe(true);
  });
});

describe("leadersModel: a list recorded in too few games to rank (T32)", () => {
  it("says there is not enough data, not that there is none", () => {
    const unranked = { ...list("goals", 4, []), ranked: false };
    const all = {
      kind: "all" as const,
      games: 10,
      lists: [list("appearances", 10, TIES), unranked, list("assists", 0, [])],
    };
    const kind = leadersModel(football([all]), "football", "leaders")?.kinds[0];
    expect(kind?.cards.map((c) => c.stat)).toEqual(["appearances"]);
    expect(kind?.notEnough).toBe("במסגרת הזו אין מספיק נתונים לדירוג לפי שערים.");
    expect(kind?.missing).toBe("במסגרת הזו אין נתונים על בישולים.");
  });
});

describe("leadersModel: nothing ranked", () => {
  it("keeps the section for the note when every recorded list is too thin to rank", () => {
    const thin = { ...list("goals", 4, []), ranked: false };
    const all = { kind: "all" as const, games: 10, lists: [thin] };
    const model = leadersModel(football([all]), "football", "leaders");
    expect(model?.kinds[0]?.cards).toEqual([]);
    expect(model?.kinds[0]?.notEnough).not.toBeNull();
    // no tabs, no notes: one sentence (T73)
    expect(model?.none).toBe("אין מספיק נתונים כדי לדרג שיאנים בעונה זו.");
    expect(model?.tabs).toBe(false);
    const none = { kind: "all" as const, games: 10, lists: [list("goals", 0, [])] };
    expect(leadersModel(football([none]), "football", "leaders")).toBeNull();
  });
});

describe("leadersModel: the tab that opens (T73)", () => {
  const thin = { ...list("goals", 4, []), ranked: false };
  const empty = { kind: "all" as const, games: 10, lists: [thin] };
  const league = { kind: "league" as const, games: 6, lists: [thin] };
  const cup = { kind: "cup" as const, games: 4, lists: [list("goals", 4, TIES)] };

  it("opens on the first tab that has a list, and on the first when it has one", () => {
    const model = leadersModel(football([empty, league, cup]), "football", "leaders");
    expect(model?.tabs).toBe(true);
    expect(model?.first).toBe(2);
    expect(model?.none).toBeNull();
    const full = { kind: "all" as const, games: 10, lists: [list("goals", 10, TIES)] };
    expect(leadersModel(football([full, league, cup]), "football", "leaders")?.first).toBe(0);
  });

  it("has the one sentence and no tabs when no tab has a list, also with several kinds", () => {
    const model = leadersModel(football([empty, league]), "football", "leaders");
    expect(model?.none).toBe("אין מספיק נתונים כדי לדרג שיאנים בעונה זו.");
    expect(model?.tabs).toBe(false);
    expect(model?.first).toBe(0);
  });
});
