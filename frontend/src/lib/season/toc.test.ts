import { describe, expect, it } from "vitest";
import type { CompetitionKind } from "../labels";
import { partOf, placesOf } from "../page-toc";
import type { KindTab } from "./games";
import { squadModel } from "./squad";
import { coach, player, seasonWith } from "./squad.fixtures";
import { seasonToc } from "./toc";

function kind(kindName: CompetitionKind, label: string, counts: number[]): KindTab {
  return {
    kind: kindName,
    label,
    groups: counts.map((count, i) => ({
      competitionId: i + 1,
      href: null,
      name: `מסגרת ${i + 1}`,
      count,
      cards: [],
    })),
  };
}

const LEAGUE = kind("league", "ליגה", [30]);
const CUP = kind("cup", "גביע", [5]);

const football = (over: Parameters<typeof seasonWith>[1]) =>
  squadModel(seasonWith("football", over));
const labels = (parts: ReturnType<typeof seasonToc>) =>
  (parts ?? []).map((part) => part.entries.map((entry) => entry.label));

describe("seasonToc", () => {
  const players = [
    player({ position: "goalkeeper" }),
    player({ position: "defender" }),
    player({ position: "defender" }),
  ];

  it("lists the staff, each position and each kind, with counts and nouns", () => {
    const parts = seasonToc(football({ coaches: [coach({})], players }), [LEAGUE, CUP]);
    expect(labels(parts)).toEqual([
      ["צוות מקצועי", "שוערים", "הגנה"],
      ["ליגה", "גביע"],
    ]);
    const squad = parts?.[0];
    expect(squad?.short).toBe("סגל");
    expect(squad?.entries[0]?.count).toBeNull();
    expect(squad?.entries[2]?.count).toEqual({ value: 2, text: "2 שחקנים" });
    const games = parts?.[1]?.entries;
    expect(games?.map((e) => e.id)).toEqual(["games-league", "games-cup"]);
    expect(games?.map((e) => e.landing)).toEqual(["games-heading", "games-heading"]);
    expect(games?.[0]?.count).toEqual({ value: 30, text: "30 משחקים" });
  });

  it("sums a kind's competitions", () => {
    const parts = seasonToc(football({ players }), [kind("league", "ליגה", [30, 6]), CUP]);
    expect(parts?.[1]?.entries[0]?.count?.value).toBe(36);
  });

  it("with one kind there is no tab: the part stands alone and is itself the one place", () => {
    const parts = seasonToc(football({ coaches: [coach({})], players }), [LEAGUE]);
    expect(parts?.[1]?.entries).toEqual([]);
    const places = placesOf(parts ?? []);
    expect(places.filter((p) => p.id === "games-heading")).toEqual([
      { id: "games-heading", label: "משחקים", count: null },
    ]);
    expect(places.map((p) => p.label)).toEqual(["צוות מקצועי", "שוערים", "הגנה", "משחקים"]);
    expect(partOf(parts ?? [], "games-heading")?.id).toBe("games-heading");
  });

  it("has one row 'שחקנים' when no player has a position", () => {
    const parts = seasonToc(football({ players: [player({}), player({})] }), [LEAGUE, CUP]);
    expect(labels(parts)[0]).toEqual(["שחקנים"]);
  });

  it("puts 'ללא עמדה' last", () => {
    const parts = seasonToc(football({ players: [player({}), player({ position: "attacker" })] }), [
      LEAGUE,
      CUP,
    ]);
    expect(labels(parts)[0]).toEqual(["התקפה", "ללא עמדה"]);
  });

  it("names every part, however short the page is", () => {
    const ids = (parts: ReturnType<typeof seasonToc>) => parts.map((part) => part.id);
    expect(ids(seasonToc(null, [LEAGUE]))).toEqual(["games-heading"]);
    expect(ids(seasonToc(football({ coaches: [coach({})] }), []))).toEqual(["squad-heading"]);
  });

  it("names the games of a season with none, where the section says so; with no section, no list", () => {
    const none = seasonToc(null, [], null, false, null, null, true);
    expect(none.map((part) => part.id)).toEqual(["games-heading"]);
    expect(seasonToc(null, [])).toEqual([]);
  });
});

describe("seasonToc with the collectible tiles", () => {
  it("puts the tiles first, one place without entries", () => {
    const players = [player({}), player({ position: "attacker" })];
    const parts = seasonToc(football({ players }), [LEAGUE], null, true);
    expect(parts.map((part) => part.id)).toEqual([
      "collect-heading",
      "squad-heading",
      "games-heading",
    ]);
    expect(parts?.[0]?.entries).toEqual([]);
    expect(parts?.[0]?.short).toBe("אספנות");
  });
});

describe("seasonToc with the library", () => {
  it("puts it after the collectible tiles, one place without entries (T196)", () => {
    const parts = seasonToc(null, [LEAGUE], null, true, null, null, false, false, true);
    expect(parts.map((part) => part.id)).toEqual([
      "collect-heading",
      "library-heading",
      "games-heading",
    ]);
    expect(parts[1]?.entries).toEqual([]);
  });
});

describe("seasonToc with the outside articles", () => {
  it("puts them last, one place without entries", () => {
    const parts = seasonToc(null, [LEAGUE], null, false, null, null, false, true);
    expect(parts.map((part) => part.id)).toEqual(["games-heading", "articles-heading"]);
    expect(parts?.[1]?.entries).toEqual([]);
  });
});

describe("seasonToc with the leaders", () => {
  const leaders = { title: "שיאנים", kinds: [], tabs: false, first: 0, none: null, narrow: false };

  it("puts the leaders between the squad and the games, one place without entries", () => {
    const players = [player({}), player({ position: "attacker" })];
    const parts = seasonToc(football({ players }), [LEAGUE], leaders);
    expect(parts.map((part) => part.id)).toEqual([
      "squad-heading",
      "leaders-heading",
      "games-heading",
    ]);
    expect(parts?.[1]?.entries).toEqual([]);
    expect(parts?.[1]?.short).toBe("שיאנים");
  });
});

describe("seasonToc with the tables", () => {
  const tables = { title: "טבלאות", tabs: false, tables: [] };
  const players = [
    player({ position: "goalkeeper" }),
    player({ position: "defender" }),
    player({ position: "defender" }),
  ];

  it("puts the tables after the squad and before the leaders, as one place with no entries", () => {
    const leaders = {
      title: "שיאנים",
      kinds: [],
      tabs: false,
      first: 0,
      none: null,
      narrow: false,
    };
    const parts = seasonToc(football({ players }), [LEAGUE], leaders, false, tables);
    expect(parts.map((part) => part.id)).toEqual([
      "squad-heading",
      "tables-heading",
      "leaders-heading",
      "games-heading",
    ]);
    const part = parts?.find((p) => p.id === "tables-heading");
    expect(part?.entries).toEqual([]);
    expect(part?.short).toBe("טבלאות");
  });
});

describe("seasonToc with the numbers", () => {
  const numbers = { title: "מספרים עונתיים", kinds: [], tabs: true };
  const players = [player({}), player({ position: "attacker" })];

  it("puts the numbers after the tiles and before the squad, one place without entries", () => {
    const parts = seasonToc(football({ players }), [LEAGUE], null, true, null, numbers);
    expect(parts.map((part) => part.id)).toEqual([
      "collect-heading",
      "numbers-heading",
      "squad-heading",
      "games-heading",
    ]);
    const part = parts?.find((p) => p.id === "numbers-heading");
    expect(part?.entries).toEqual([]);
    expect(part?.short).toBe("מספרים");
  });
});
