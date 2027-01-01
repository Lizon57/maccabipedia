import { describe, expect, it } from "vitest";
import { opponentModel } from "./model";
import {
  ALL_VIEW,
  GAMES,
  game,
  NEW,
  OLD,
  oneName,
  record,
  summary,
  twoNames,
} from "./opponent.fixtures";

describe("opponentModel: the page", () => {
  it("names the club by the group's name and the sport, with the country", () => {
    const model = opponentModel(twoNames());
    expect(model.h1).toBe(NEW);
    expect(model.pageTitle).toBe(`${NEW} · כדורגל`);
    expect(model.country).toBe("ישראל");
    expect(model.breadcrumb.map((crumb) => crumb.label)).toEqual(["כדורגל", "יריבות", NEW]);
    // the sport's page is not built: muted text, never a link
    expect(model.breadcrumb.map((crumb) => crumb.href)).toEqual([null, "/opponents", null]);
  });

  it("passes the tiles' numbers, leaving out a group with none", () => {
    expect(opponentModel(twoNames()).collect).toEqual({
      ticket: { count: 12, href: "/tickets?opponent=181#results" },
      program: { count: 1 },
    });
    expect(opponentModel(oneName()).collect).toEqual({});
  });

  it("has a toggle only for a club with several names, the view of all names first", () => {
    const many = opponentModel(twoNames());
    expect(many.hasNames).toBe(true);
    expect(many.views.map((view) => [view.label, view.count])).toEqual([
      ["כל השמות", 7],
      [NEW, 2],
      [OLD, 5],
    ]);
    const one = opponentModel(oneName());
    expect(one.hasNames).toBe(false);
    expect(one.views).toHaveLength(1);
    expect(one.country).toBeNull();
  });

  it("says games in the box's word, one game as 'משחק'", () => {
    const [all, , old] = opponentModel(twoNames()).views;
    expect(all?.word).toBe("משחקים");
    expect(old?.word).toBe("משחקים");
    const one = opponentModel(twoNames({ views: [{ ...ALL_VIEW, record: record({ games: 1 }) }] }));
    expect(one.views[0]?.word).toBe("משחק");
  });
});

describe("opponentModel: facts and rows", () => {
  it("gives each view its own facts: wins, draws, losses, goals, the win percent", () => {
    const [all, news] = opponentModel(twoNames()).views;
    expect(all?.facts.map(({ label, value }) => ({ label, value }))).toEqual([
      { label: "ניצחונות", value: "4" },
      { label: "תיקו", value: "2" },
      { label: "הפסדים", value: "1" },
      { label: "שערים", value: "10:5" },
      { label: "אחוז ניצחונות", value: "57%" }, // 4 of 7
    ]);
    expect(news?.facts.map((fact) => fact.value)).toEqual(["1", "0", "1", "4:3", "50%"]);
  });

  it("opens the club's wins in the search, and nothing for one of its names", () => {
    const page = twoNames();
    const [all, news] = opponentModel(page).views;
    expect(all?.facts[0]?.href).toBe(`/games?opponent=${page.id}&result=win#results`);
    expect(news?.facts.filter((fact) => fact.href)).toEqual([]);
  });

  it("has the sport's word for the goals, and a draw only where the club has one", () => {
    const basketball = (draws: number) =>
      opponentModel(
        twoNames({
          sport: "basketball",
          views: [{ ...ALL_VIEW, record: record({ games: 3, wins: 3 - draws, draws }) }],
        }),
      );
    expect(basketball(0).hasDraw).toBe(false);
    expect(basketball(0).views[0]?.facts.map((fact) => fact.label)).toEqual([
      "ניצחונות",
      "הפסדים",
      "נקודות",
      "אחוז ניצחונות",
    ]);
    expect(basketball(1).hasDraw).toBe(true);
    expect(opponentModel(twoNames()).hasDraw).toBe(true);
    expect(opponentModel(twoNames({ sport: "volleyball" })).scoredLabel).toBe("מערכות");
  });

  it("has football's draw column even for a club that never drew", () => {
    const never = twoNames({
      views: [{ ...ALL_VIEW, record: record({ games: 2, wins: 2 }) }],
    });
    expect(opponentModel(never).hasDraw).toBe(true);
  });

  it("lists the competitions as the API gave them, then home and away, then the total", () => {
    const [all] = opponentModel(twoNames()).views;
    expect(all?.competitions.map((row) => [row.key, row.label, row.cells.games])).toEqual([
      ["c:1", "ליגה לאומית", "6"],
      ["c:2", "גביע המדינה", "1"],
    ]);
    expect(all?.places.map((row) => [row.key, row.label, row.cells.games])).toEqual([
      ["p:home", "בית", "4"],
      ["p:away", "חוץ", "3"],
    ]);
    expect(all?.total.label).toBe("סך הכול");
    expect(all?.total.cells).toEqual({
      games: "7",
      wins: "4",
      draws: "2",
      losses: "1",
      scored: "10:5",
      percent: "57%",
    });
  });

  it("writes points of 4 digits with a comma, on both sides of the colon", () => {
    const views = [{ ...ALL_VIEW, record: record({ games: 12, scored: 1012, conceded: 1000 }) }];
    expect(opponentModel(twoNames({ views })).views[0]?.total.cells.scored).toBe("1,012:1,000");
  });

  it("says a game with no known result counts in the games only", () => {
    const [view] = opponentModel(oneName()).views;
    expect(view?.noResult).toBe("משחק אחד בלי תוצאה ידועה");
    expect(opponentModel(twoNames()).views[0]?.noResult).toBeNull();
    const three = twoNames({
      views: [{ ...ALL_VIEW, record: record({ games: 5, no_result: 3 }) }],
    });
    expect(opponentModel(three).views[0]?.noResult).toBe("3 משחקים בלי תוצאה ידועה");
  });
});

describe("opponentModel: the memory games", () => {
  it("has four cards titled, for a view of more than 5 games, none for fewer", () => {
    const [all, news, old] = opponentModel(twoNames()).views;
    expect(all?.memory?.map((item) => item.title)).toEqual([
      "הניצחון הגדול",
      "ההפסד הגדול",
      "המפגש הראשון",
      "המפגש האחרון",
    ]);
    expect(all?.memory?.map((item) => item.card.id)).toEqual([5, 7, 1, 7]);
    expect(news?.memory).toBeNull();
    expect(old?.memory).toBeNull();
  });

  it("writes the competition on each card, before the stage", () => {
    const [all] = opponentModel(twoNames()).views;
    for (const item of all?.memory ?? []) {
      const game = twoNames().games.find((each) => each.id === item.card.id);
      expect(item.card.stage?.startsWith(`${game?.competition.name}`)).toBe(true);
    }
  });

  it("leaves a card out when the view has no such game", () => {
    const memory = { biggest_win: summary(5), biggest_loss: null };
    const noLoss = twoNames({
      views: [{ ...ALL_VIEW, memory: { ...memory, first: summary(1), last: summary(7) } }],
    });
    expect(opponentModel(noLoss).views[0]?.memory?.map((item) => item.key)).toEqual([
      "win",
      "first",
      "last",
    ]);
  });
});

describe("opponentModel: the games", () => {
  const rows = opponentModel(twoNames()).games;

  it("has a row per game, newest first, with the name of the time", () => {
    expect(rows.map((row) => row.id)).toEqual(GAMES.map((each) => each.id));
    expect(rows.map((row) => row.name).slice(0, 3)).toEqual([NEW, OLD, NEW]);
  });

  it("writes the date, the score with a colon and the words, and links the game", () => {
    const [first] = rows;
    expect(first).toMatchObject({
      date: "25.12.1993",
      score: "2:3",
      win: false,
      words: "הפסד",
      href: "/football/games/7",
      competition: "c:1",
      place: "p:home",
      placeLabel: "בית",
      venue: "בלומפילד",
      season: "1976/77",
    });
    expect(rows[2]).toMatchObject({ win: true, competition: "c:2", place: "p:away" });
  });

  it("keys a renamed competition by its group, and radius as neutral", () => {
    const [radius] = opponentModel(
      twoNames({ games: [game({ id: 9, home_away: "radius", competition_group_id: 77 })] }),
    ).games;
    expect(radius).toMatchObject({ place: "p:neutral", competition: "c:77", placeLabel: "רדיוס" });
  });

  it("shows no score as '–', an unknown place and ground as null, says how a game was decided in words", () => {
    const [none, ...rest] = opponentModel(oneName()).games;
    expect(none).toMatchObject({ score: "–", place: null, placeLabel: null, venue: null });
    expect(none?.words).toBe("תוצאה לא ידועה");
    expect(rest).toHaveLength(1);
    const [technical, shootout] = opponentModel(
      twoNames({
        games: [
          game({ id: 1, awarded: "win", result: "win", score: { maccabi: 3, opponent: 0 } }),
          game({ id: 2, penalties: "lost", result: "loss" }),
        ],
      }),
    ).games;
    expect(technical).toMatchObject({ words: "ניצחון טכני", win: true });
    expect(shootout).toMatchObject({ words: "הפסד בפנדלים" });
  });
});

describe("opponentModel: the rest of the games", () => {
  it("has an address for them only when the page was not sent them all", () => {
    expect(opponentModel(twoNames()).gamesAddress).toBeNull(); // 7 games, all sent
    const long = twoNames({ views: [{ ...ALL_VIEW, record: record({ games: 12 }) }] });
    expect(opponentModel(long).gamesAddress).toBe("/api/sports/football/opponents/181/games");
    expect(opponentModel(long).seasonsHref).toBe("/seasons");
    expect(opponentModel(twoNames({ sport: "volleyball" })).seasonsHref).toBe(
      "/seasons?sport=volleyball",
    );
  });
});

describe("opponentModel: the leaders", () => {
  it("gives each name its own block, with ids of its own, and null where none is recorded", () => {
    const [all, news, old] = opponentModel(twoNames()).views;
    expect(all?.leaders?.kinds[0]?.cards[0]?.rows).toEqual([
      [0, 7],
      [1, 5],
      [2, 5],
    ]);
    expect(news?.leaders?.kinds[0]?.cards[0]?.rows).toEqual([[0, 2]]);
    expect(old?.leaders).toBeNull();
    // a tab kept for one name's block can never be one of another's
    expect(all?.leaders?.kinds[0]?.panelId).toBe("leaders-v0-all");
    expect(news?.leaders?.kinds[0]?.panelId).toBe("leaders-v1-all");
  });

  it("does not say in how many games a list was recorded (owner)", () => {
    const page = structuredClone(twoNames());
    const list = page.views[0]?.leaders?.kinds[0]?.lists[0];
    if (list !== undefined) list.recorded = 3; // of 7
    expect(opponentModel(page).views[0]?.leaders?.kinds[0]?.cards[0]?.partial).toBeNull();
  });

  it("gives a list that is cut the address of the whole one, with the view's name", () => {
    const page = structuredClone(twoNames());
    for (const view of page.views) {
      const list = view.leaders?.kinds[0]?.lists[0];
      if (list !== undefined) list.count = 99;
    }
    const [all, news] = opponentModel(page).views;
    const base = `/api/sports/football/opponents/${page.id}/leaders/all/appearances`;
    expect(all?.leaders?.kinds[0]?.cards[0]?.fullList).toBe(base);
    const name = encodeURIComponent(page.views[1]?.name ?? "");
    expect(news?.leaders?.kinds[0]?.cards[0]?.fullList).toBe(`${base}?name=${name}`);
    expect(opponentModel(twoNames()).views[0]?.leaders?.kinds[0]?.cards[0]?.fullList).toBeNull();
  });
});
