import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type GameRowModel, gameRow } from "@/lib/games-list/rows";
import { game } from "@/lib/opponent/opponent.fixtures";
import { type GameColumn, GamesList } from "./games-list";
import type { Games } from "./use-games-list";

// A ground's list, as a venue page will draw it: its own columns, no word of any page.
const VENUE: GameColumn[] = ["competition", "stage", "opponent", "season"];

const row = (id: number): GameRowModel => ({
  id,
  href: `/football/games/${id}`,
  name: `יריבה ${id}`,
  competition: "c:1",
  place: null,
  date: "02.10.1976",
  score: "1:0",
  win: true,
  words: "ניצחון",
  competitionName: "ליגה",
  stage: "מחזור 1",
  placeLabel: null,
  venue: null,
  opponentHref: null,
  venueHref: null,
  season: "1976/77",
  seasonHref: "/football/seasons/1976-77",
});

function render(rows: number, over: Partial<Games> & { open?: boolean } = {}): string {
  const { open = false, ...rest } = over;
  const games: Games = {
    list: {
      open,
      full: null,
      waiting: false,
      load: "idle",
      onOpen: () => {},
      retry: () => {},
      boxKey: "box",
    },
    matching: Array.from({ length: rows }, (_, i) => row(i + 1)),
    count: rows,
    long: rows > 10,
    ...rest,
  };
  return renderToStaticMarkup(
    createElement(GamesList, {
      id: "games",
      games,
      columns: VENUE,
      resetKey: "",
      seasonsHref: "/seasons",
    }),
  );
}

const bodyRows = (out: string) => out.match(/<tbody>[\s\S]*<\/tbody>/)?.[0].match(/<tr/g)?.length;

describe("a list of games", () => {
  it("has the date and the result first, then the columns it is given", () => {
    const heads = [...render(2).matchAll(/<th[^>]*scope="col"[^>]*>([^<]*)<\/th>/g)];
    expect(heads.map((head) => head[1])).toEqual([
      "תאריך",
      "תוצאה",
      "מסגרת",
      "שלב",
      "שם היריבה",
      "עונה",
    ]);
  });

  it("says how a game was decided once, in words, with no mark in brackets", () => {
    const rows = [
      game({ id: 1, penalties: "won", result: "win" }),
      game({ id: 2, awarded: "win", result: "win", score: { maccabi: 3, opponent: 0 } }),
    ].map((each) => gameRow(each, "football"));
    const out = render(rows.length, { matching: rows });
    expect(out.match(/ניצחון בפנדלים/g)).toHaveLength(1);
    expect(out.match(/ניצחון טכני/g)).toHaveLength(1);
    expect(out).not.toMatch(/\((בפנ|ט׳)/);
  });

  it("of 10 games or fewer is the tall table, with no button and no line about the rest", () => {
    const out = render(10);
    expect(bodyRows(out)).toBe(10);
    expect(out).toMatch(/_tall_/);
    expect(out).not.toContain("הצג הכל");
    expect(out).not.toContain("כל המשחקים נמצאים בעמודי העונות");
  });

  it("closed, shows 10 rows in a plain table, the full number, the button and the line", () => {
    const out = render(12);
    expect(bodyRows(out)).toBe(10);
    expect(out).not.toMatch(/_tall_/);
    expect(out).toContain(">12<");
    expect(out).toContain("הצג הכל");
    expect(out).toMatch(/<a [^>]*href="\/seasons"[^>]*>כל המשחקים נמצאים בעמודי העונות<\/a>/);
  });

  it("open, shows every row in the tall table, drawn only near the screen from 21 (T77)", () => {
    expect(bodyRows(render(20, { open: true }))).toBe(20);
    expect(render(20, { open: true })).not.toMatch(/_deferred_/);
    const out = render(21, { open: true });
    expect(out).toMatch(/_tall_/);
    expect(out).toMatch(/_deferred_/);
  });

  it("has no button once open: 'הצג הכל' is one way", () => {
    expect(render(12, { open: true })).not.toContain("<button");
  });

  it("writes no number while it is not known, and never says there are no games then", () => {
    const out = render(0, { count: null, long: true });
    expect(out).not.toContain("אין משחקים");
    expect(out).not.toMatch(/<span class="_count/);
    expect(out).not.toContain("הצג הכל");
    expect(render(0, { long: true })).toContain("אין משחקים שמתאימים לבחירה");
  });
});
