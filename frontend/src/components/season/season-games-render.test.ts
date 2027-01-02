import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CompetitionRef, GameSummary, SeasonGames as SeasonData } from "@/lib/api/types";
import { seasonGamesModel } from "@/lib/season/games";
import { SeasonGames } from "./season-games";

const LEAGUE: CompetitionRef = { id: 1, name: "ליגת העל", official: true, kind: "league" };
const CUP: CompetitionRef = { id: 2, name: "גביע המדינה", official: true, kind: "cup" };
const EUROPE: CompetitionRef = { id: 3, name: "CEV CUP", official: true, kind: "international" };
const FRIENDLY: CompetitionRef = { id: 9, name: "ידידות", official: false, kind: "other" };

let nextId = 100;
function game(over: Partial<GameSummary> = {}): GameSummary {
  nextId += 1;
  return {
    id: nextId,
    played_on: "2021-08-29",
    kickoff: null,
    competition: LEAGUE,
    fixture: "מחזור 1",
    opponent: { id: 7, name: "הפועל חיפה" },
    home_away: "home",
    venue: null,
    score: { maccabi: 3, opponent: 2 },
    result: "win",
    awarded: null,
    penalties: null,
    title: null,
    ...over,
  };
}

function render(games: GameSummary[], noGames = false): string {
  const data: SeasonData = {
    sport: "football",
    season: { id: 1, label: "2021/22", slug: "2021-22", start_year: 2021 },
    record: {
      games: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      no_result: 0,
      scored: 0,
      conceded: 0,
      clean_sheets: 0,
    },
    achievements: [],
    games,
    competition_pages: {},
    squad: { coaches: [], staff: [], players: [], scorers_ranked: true, lineups_partial: false },
    leaders: null,
    numbers: null,
    tables: [],
    collectibles: { poster: 0, ticket: 0, program: 0, scarf: 0, season_card: 0 },
    song_count: 0,
    library: [],
    articles: [],
    previous: null,
    next: null,
  };
  return renderToStaticMarkup(
    createElement(SeasonGames, { kinds: seasonGamesModel(data), sport: "football", noGames }),
  );
}

const linksOf = (out: string) => out.match(/<a [^>]*>[\s\S]*?<\/a>/g) ?? [];
/** The text of a piece of markup in DOM order: what names a link with no `aria-label`. */
const textOf = (out: string) =>
  out
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const tags = (out: string, role: string) =>
  out.match(new RegExp(`<[a-z]+ [^>]*role="${role}"[^>]*>`, "g")) ?? [];

function onlyCard(over: Partial<GameSummary>): string {
  const [card, ...rest] = linksOf(render([game(over)]));
  if (card === undefined || rest.length > 0) throw new Error("expected one card");
  return card;
}

const HEAD = "29 באוגוסט 2021 מחזור 1";

describe("SeasonGames", () => {
  it("renders nothing for a season with no official game", () => {
    expect(render([game({ competition: FRIENDLY })])).toBe("");
    // Unofficial games are games: the empty line is only for a season with none at all.
    expect(render([game({ competition: FRIENDLY })], false)).toBe("");
  });

  it("says so under the bar of a season with no game at all", () => {
    const out = render([], true);
    expect(out).toContain('aria-labelledby="games-heading"');
    expect(out).toContain('id="games-heading"');
    expect(textOf(out)).toBe("משחקים אין משחקים ידועים לעונה זו");
    expect(linksOf(out)).toEqual([]);
    expect(render([], false)).toBe("");
  });

  it("never shows the empty line beside real games", () => {
    expect(render([game()], true)).not.toContain("אין משחקים ידועים");
  });

  it("has one link per official game, and no aria-label on or in any of them", () => {
    const games = [game(), game(), game({ competition: CUP }), game({ competition: EUROPE })];
    const cards = linksOf(render([...games, game({ competition: FRIENDLY })]));
    expect(cards.map((card) => card.match(/href="([^"]*)"/)?.[1])).toEqual(
      games.map((g) => `/football/games/${g.id}`),
    );
    for (const card of cards) expect(card).not.toContain("aria-label");
  });

  it("is a labelled section with a heading per competition, the name isolated", () => {
    const out = render([game({ competition: EUROPE })]);
    expect(out).toContain('aria-labelledby="games-heading"');
    expect(out).toContain('id="games-heading"');
    expect(out).toContain('id="games-competition-3"');
    expect(out).toContain("<bdi>CEV CUP</bdi>");
    expect(out).toContain('aria-labelledby="games-competition-3"');
  });

  it("has no tab list for one kind", () => {
    const out = render([game(), game()]);
    expect(tags(out, "tablist")).toEqual([]);
    expect(tags(out, "tab")).toEqual([]);
    expect(tags(out, "tabpanel")).toEqual([]);
  });

  it("renders every kind's panel, all hidden but the first", () => {
    const out = render([game({ competition: EUROPE }), game({ competition: CUP }), game()]);
    expect(tags(out, "tab")).toHaveLength(3);
    const panels = tags(out, "tabpanel");
    expect(panels.map((panel) => panel.match(/aria-label="([^"]*)"/)?.[1])).toEqual([
      "ליגה",
      "גביע",
      "בינלאומי",
    ]);
    expect(panels.map((panel) => panel.includes(" hidden"))).toEqual([false, true, true]);
    // The hidden panels' games are in the HTML, for scripting off.
    expect(linksOf(out)).toHaveLength(3);
  });

  it("reads a plain card as date, stage, teams and scores, then the result", () => {
    expect(textOf(onlyCard({}))).toBe(`${HEAD} מכבי תל אביב 3 הפועל חיפה 2 3:2 ניצחון`);
  });

  it("shows a dash for both scores when there is no score; the words are for screen readers", () => {
    const card = onlyCard({ score: null, result: null });
    expect(textOf(card)).toBe(`${HEAD} מכבי תל אביב – הפועל חיפה – תוצאה לא ידועה`);
    expect(card).toContain('<span class="sr-only">תוצאה לא ידועה</span>');
  });

  it("shows an unknown opponent as muted לא ידוע", () => {
    const card = onlyCard({ opponent: { id: 8, name: "לא ידוע" } });
    expect(card).toMatch(/_unknown_\w+">לא ידוע</);
    expect(card).not.toContain("<bdi>לא ידוע</bdi>");
    expect(textOf(card)).toBe(`${HEAD} מכבי תל אביב 3 לא ידוע 2 3:2 ניצחון`);
  });

  it("writes a technical win beside the winner, hidden from screen readers, who hear it once", () => {
    const card = onlyCard({ awarded: "win", score: { maccabi: 3, opponent: 0 } });
    expect(textOf(card)).toBe(`${HEAD} מכבי תל אביב (ט׳) 3 הפועל חיפה 0 3:0 ניצחון טכני`);
    expect(card).toMatch(/aria-hidden="true">\(ט׳\)</);
  });

  it("reads a title game's words once, after the teams, then the result", () => {
    const card = onlyCard({ home_away: "away", title: "championship" });
    expect(textOf(card)).toBe(`${HEAD} הפועל חיפה 2 מכבי תל אביב 3 זכייה באליפות 3:2 ניצחון`);
    // The words are for screen readers only; the trophy is decoration: hidden, with no text of its
    // own, right before Maccabi's name (the second row).
    expect(card).toContain('<span class="sr-only">זכייה באליפות</span>');
    expect(card.match(/<svg [^>]*aria-hidden="true"/g)).toHaveLength(1);
    expect(card.indexOf("<svg")).toBeGreaterThan(card.indexOf("הפועל חיפה"));
    expect(card.indexOf("<svg")).toBeLessThan(card.indexOf("מכבי תל אביב"));
    expect(card).not.toContain("aria-label");
  });
});

describe("a card with no round", () => {
  it("has no row for it", () => {
    expect(onlyCard({})).toMatch(/_stage_/);
    expect(onlyCard({ fixture: null })).not.toMatch(/_stage_/);
  });
});

describe("the legend of the games' bottom lines", () => {
  const signs = (games: GameSummary[]) =>
    [...render(games).matchAll(/_sign-(win|draw|loss)_/g)].map((m) => m[1]);
  const draw = () => game({ result: "draw", score: { maccabi: 1, opponent: 1 } });
  const loss = () => game({ result: "loss", score: { maccabi: 0, opponent: 1 } });

  it("opens from the title and lists only the results on the page, in one order", () => {
    const out = render([loss(), game(), draw()]);
    expect(out).toContain('popoverTarget="games-heading-legend"');
    expect(signs([loss(), game(), draw()])).toEqual(["win", "draw", "loss"]);
    expect(signs([game()])).toEqual(["win"]);
  });
  it("calls no game without a result a draw, and then there is no legend", () => {
    const none = game({ result: null, score: null });
    expect(signs([none])).toEqual([]);
    expect(render([none])).not.toContain("popover");
  });
});
