import { describe, expect, it } from "vitest";
import { ticketPicture, ticketTile } from "./card";
import { filters, game, item, rows } from "./tickets.fixtures";

const size = { width: 640, height: 400 };
const PICTURES = { small: { src: "small", ...size }, large: { src: "large", ...size } };
const one = (over: Parameters<typeof item>[1], query?: Record<string, string>) => {
  const [row] = rows([item(5, over)]);
  if (row === undefined) throw new Error("no row");
  return ticketTile(row, PICTURES, query && filters(query));
};

describe("ticketTile", () => {
  it("says the opponent and competition, the result and date, and opens the game", () => {
    expect(one({})).toMatchObject({
      name: "הפועל חיפה",
      line: ["ליגת העל"],
      side: { top: [{ ltr: "4:0" }], foot: [{ ltr: "07.08.2004" }], result: "win" },
      href: "/football/games/5",
      picture: PICTURES.small,
    });
  });

  it("says the game that fits the filters", () => {
    const games = [game(11), game(12, { club_id: 2, opponent: "בני יהודה", score: null })];
    const tile = one({ games }, { opponent: "2" });
    expect(tile).toMatchObject({ name: "בני יהודה", href: "/football/games/12" });
    expect(tile.side?.top).toBeNull();
  });

  it("opens the large picture for a season card and a ticket with no game", () => {
    const card = one({ kind: "season_card", games: [], seasons: ["2013/14", "2015/16"] });
    expect(card).toMatchObject({ name: "מנוי", line: ["כדורגל"], href: "large" });
    expect(card.side?.foot).toEqual([{ ltr: "2013/14–2015/16" }]);
    const asked = one(
      { kind: "season_card", games: [], seasons: ["2013/14", "2015/16"] },
      {
        season: "2015-16",
      },
    );
    expect(asked.side?.foot).toEqual([{ ltr: "2015/16" }]);
    expect(one({ games: [] })).toMatchObject({ name: "משחק לא רשום", line: [], href: "large" });
  });

  it("has no link with no game and no picture", () => {
    const [row] = rows([item(5, { games: [] })]);
    expect(row && ticketTile(row, null).href).toBeNull();
  });
});

describe("ticketPicture", () => {
  const said = (over: Parameters<typeof item>[1]) => {
    const [row] = rows([item(5, over)]);
    if (row === undefined) throw new Error("no row");
    return ticketPicture(row, ticketTile(row, PICTURES), PICTURES);
  };

  it("says the opponent and score, the competition and date, and the way to the game", () => {
    expect(said({})).toMatchObject({
      title: "כרטיס המשחק",
      heading: ["הפועל חיפה", " ", { ltr: "4:0" }],
      line: ["ליגת העל", " · ", { ltr: "07.08.2004" }],
      href: "/football/games/5",
      small: "small",
    });
  });

  it("names a season card once, then its branch and season, with no button", () => {
    expect(said({ kind: "season_card", games: [] })).toMatchObject({
      title: "מנוי",
      heading: ["כדורגל"],
      line: [{ ltr: "2004/05" }],
      href: null,
    });
    expect(said({ games: [] })).toMatchObject({ heading: ["משחק לא רשום"], href: null });
  });
});
