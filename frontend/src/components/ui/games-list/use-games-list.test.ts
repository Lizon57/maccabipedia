import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameRowModel } from "@/lib/games-list/rows";
import { type Games, useGamesList } from "./use-games-list";

// Before any answer came: what the hook makes of the first games the page was sent.
const row = (id: number, name: string, competition = "c:1"): GameRowModel => ({
  id,
  href: null,
  name,
  competition,
  place: null,
  date: "02.10.1976",
  score: "1:0",
  win: true,
  words: "ניצחון",
  competitionName: "",
  stage: "",
  placeLabel: null,
  venue: null,
  opponentHref: null,
  venueHref: null,
  season: "1976/77",
  seasonHref: null,
});

// 30 games, newest first: 10 of the new name (100..91), then the old name's 10 newest (60..51), one
// of them (55) a cup game. 18 of the 30 are the new name's and 12 the old one's.
const FIRST = [
  ...Array.from({ length: 10 }, (_, i) => row(100 - i, "חדש")),
  ...Array.from({ length: 10 }, (_, i) => row(60 - i, "ישן", i === 5 ? "c:2" : "c:1")),
];

type Asked = Parameters<typeof useGamesList>[0];

function Probe({ asked, found }: { asked: Asked; found: (games: Games) => void }) {
  found(useGamesList(asked));
  return null;
}

function ask(over: Partial<Asked>): Games {
  const asked: Asked = {
    id: "games",
    first: FIRST,
    total: 30,
    address: "/api/games",
    sport: "football",
    name: null,
    rows: [],
    ...over,
  };
  const results: Games[] = [];
  renderToStaticMarkup(createElement(Probe, { asked, found: (games) => results.push(games) }));
  const [result] = results;
  if (result === undefined) throw new Error("the hook did not run");
  return result;
}

const ids = (games: Games) => games.matching.map((game) => game.id);
const newest = [100, 99, 98, 97, 96, 95, 94, 93, 92, 91];

describe("useGamesList before the whole list is here", () => {
  it("shows a name's 10 newest games and its number at once", () => {
    expect(ids(ask({}))).toEqual(newest);
    expect(ask({}).count).toBe(30);
    const old = ask({ name: "ישן", total: 12 });
    expect(ids(old)).toEqual([60, 59, 58, 57, 56, 55, 54, 53, 52, 51]);
    expect(old.count).toBe(12);
  });

  it("takes a name's first games and then the rows, so no old game stands under a gap", () => {
    // The cup game is the old name's: not among the 10 newest of every name.
    expect(ids(ask({ rows: ["c:2"] }))).toEqual([]);
    expect(ids(ask({ rows: ["c:2"], name: "ישן", total: 12 }))).toEqual([55]);
  });

  it("writes no number while rows are chosen", () => {
    expect(ask({ rows: ["c:1"] }).count).toBeNull();
  });

  it("knows the number of a name of 10 games or fewer, and of a page that was sent them all", () => {
    expect(ask({ rows: ["c:2"], name: "ישן", total: 10 }).count).toBe(1);
    const sent = ask({ rows: ["c:2"], address: null, total: 20 });
    expect(ids(sent)).toEqual([55]);
    expect(sent.count).toBe(1);
    expect(sent.long).toBe(true);
  });

  it("is not long with 10 games or fewer and nothing to ask for", () => {
    expect(ask({ first: FIRST.slice(0, 10), total: 10, address: null }).long).toBe(false);
  });
});
