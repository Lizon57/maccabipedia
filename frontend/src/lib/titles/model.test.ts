import { describe, expect, it } from "vitest";
import type { PlayerTitles, Sport, TitlesPage } from "@/lib/api/types";
import { addressesOf, BY_HAND, nameOf, PICTURES } from "../pictures.fixtures";
import {
  bannerSlides,
  cabinetModel,
  latestModel,
  promotionsText,
  resultLine,
  sportCards,
} from "./model";
import { game, latest, titlesPage } from "./titles.fixtures";

describe("bannerSlides", () => {
  it("is a slide a branch, each button going to that branch's cabinet", () => {
    const slides = bannerSlides(titlesPage());
    expect(slides.map((slide) => [slide.key, slide.href])).toEqual([
      ["football", "/football/titles"],
      ["basketball", "/basketball/titles"],
      ["volleyball", "/volleyball/titles"],
    ]);
    expect(slides.map((slide) => slide.button)).toEqual([
      "לארון התארים בכדורגל",
      "לארון התארים בכדורסל",
      "לארון התארים בכדורעף",
    ]);
  });

  it("counts every number from the answer", () => {
    const [football, basketball, volleyball] = bannerSlides(titlesPage());
    expect(football?.text).toContain("ובארון כבר 5 תארים");
    expect(basketball?.title).toBe("הכדורסל חוגגים 6 תארים");
    expect(basketball?.text).toContain("ל־6 זכיות");
    // 2 championships, 1 State Cup, and the 1 other title (4 in all)
    expect(volleyball?.text).toContain("עם 2 אליפויות וגביע מדינה אחד");
    expect(volleyball?.text).toContain("בעוד תואר אחד.");
  });

  it("asks only for pictures the storage holds", () => {
    for (const slide of bannerSlides(titlesPage())) {
      if (slide.photo === null) throw new Error("no photo");
      for (const address of addressesOf(slide.photo)) {
        expect(BY_HAND, address).toContain(nameOf(address));
      }
    }
  });

  it("holds the photos we have: every width of two, the one narrow file of the basketball's", () => {
    const [football, basketball] = bannerSlides(titlesPage());
    expect(football?.photo?.srcSet).toBe(
      [800, 1080, 1280]
        .map((width) => `${PICTURES}/w${width}/titles/banner/football.jpg ${width}w`)
        .join(", "),
    );
    expect(basketball?.photo).toMatchObject({
      src: `${PICTURES}/titles/banner/basketball-740.webp`,
      srcSet: `${PICTURES}/titles/banner/basketball-740.webp 740w`,
    });
  });
});

describe("sportCards", () => {
  it("has a row a shelf and one scale for all the cards", () => {
    const [football, basketball] = sportCards(titlesPage());
    expect(football?.total).toBe("5");
    expect(football?.rows.map((row) => row.count)).toEqual(["3", "2"]);
    // the largest shelf of all is the basketball's 4 championships
    expect(basketball?.rows[0]?.share).toBe(100);
    expect(football?.rows[0]?.share).toBe(75);
    expect(football?.button).toBe("לארון התארים בכדורגל");
  });

  it("writes a count of 4 digits with a comma", () => {
    const page = titlesPage();
    const group = page.sports[0]?.groups[0];
    if (group === undefined || page.sports[0] === undefined) throw new Error("fixture");
    group.wins = Array.from({ length: 1000 }, (_, i) => ({ label: `x${i}`, slug: "1937" }));
    page.sports[0].count = 1002;
    const [football] = sportCards(page);
    expect([football?.total, football?.rows[0]?.count]).toEqual(["1,002", "1,000"]);
  });
});

describe("resultLine", () => {
  const spoken = "גביע המדינה 2025/26";
  it("says a win with its score and the club", () => {
    expect(resultLine(game(), spoken)).toMatchObject({
      words: "ניצחון",
      score: "86:75",
      preposition: "על",
      opponent: "הפועל תל אביב",
      label: "ניצחון 86:75 על הפועל תל אביב, גביע המדינה 2025/26",
    });
  });

  it("says a title won on penalties, a draw and a defeat as the game was", () => {
    const shootOut = game({ score: { maccabi: 0, opponent: 0 }, penalties: "won" });
    expect(resultLine(shootOut, spoken)).toMatchObject({ words: "ניצחון בפנדלים", score: "0:0" });
    const draw = game({ result: "draw", score: { maccabi: 1, opponent: 1 } });
    expect(resultLine(draw, spoken)).toMatchObject({ words: "תיקו", preposition: "מול" });
    const loss = game({ result: "loss", score: { maccabi: 0, opponent: 1 } });
    expect(resultLine(loss, spoken)).toMatchObject({ words: "הפסד", preposition: "מול" });
  });

  it("leaves out an unknown club and says nothing of a game with no score", () => {
    const unknown = resultLine(game({ opponent: { id: 1, name: "לא ידוע" } }), spoken);
    expect(unknown?.opponent).toBeNull();
    expect(unknown?.label).toBe("ניצחון 86:75, גביע המדינה 2025/26");
    expect(resultLine(game({ score: null }), spoken)).toBeNull();
    expect(resultLine(game({ result: null }), spoken)).toBeNull();
  });
});

describe("latestModel", () => {
  it("puts the newest on the stage and the rest in the list, each going to its season and game", () => {
    const page = titlesPage({
      latest: [latest(), latest({ sport: "football", label: "2025/26", slug: "2025-26" })],
    });
    const { stage, before } = latestModel(page);
    expect(stage).toMatchObject({
      sport: "basketball",
      seasonHref: "/basketball/seasons/2026-27",
      game: { href: "/basketball/games/7", date: "09.11.2026", fullDate: "9 בנובמבר 2026" },
    });
    expect(stage?.game?.venue).toBe("היכל טוטו");
    expect(before.map((entry) => entry.season)).toEqual(["2025/26"]);
  });

  it("has no game for a title with none marked, and no venue for an unknown one", () => {
    const { stage, before } = latestModel(
      titlesPage({
        latest: [latest({ game: null }), latest({ game: game({ venue: null }) })],
      }),
    );
    expect(stage?.game).toBeNull();
    expect(before[0]?.game?.venue).toBeNull();
  });

  it("is empty with no titles", () => {
    expect(latestModel(titlesPage({ latest: [] }))).toEqual({ stage: null, before: [] });
  });
});

/** A branch where nobody has a title: the cabinet's tests are of the shelves. */
const noTitled = (sport: Sport): PlayerTitles => ({
  sport,
  count: 0,
  players: [],
  cups: [],
  decades: [],
});
const cabinetOf = (page: TitlesPage, sport: Sport) => cabinetModel(page, sport, noTitled(sport));

describe("cabinetModel", () => {
  it("has a shelf a competition with its cups newest first, each opening its season", () => {
    const cabinet = cabinetOf(titlesPage(), "football");
    expect(cabinet.lead).toBe("5 תארים רשמיים בכדורגל, גביע לכל זכייה.");
    expect(cabinet.shelves.map((shelf) => [shelf.name, shelf.count, shelf.cup])).toEqual([
      ["אליפות המדינה", "3", "plate"],
      ["גביע המדינה", "2", "state_cup"],
    ]);
    expect(cabinet.shelves[0]?.wins[0]).toMatchObject({
      label: "2025/26",
      href: "/football/seasons/2025-26",
      spoken: "אליפות המדינה",
    });
    expect(cabinet.promotions).toEqual([]);
  });

  it("says each shelf's newest season, in words only when there are older ones", () => {
    const lasts = (sport: Sport) =>
      cabinetOf(titlesPage(), sport).shelves.map((shelf) => [shelf.count, shelf.last]);
    expect(lasts("football")[0]).toEqual(["3", "האחרון: 2025/26"]);
    expect(lasts("volleyball").filter(([count]) => count === "1")).not.toEqual([]);
    for (const [count, last] of lasts("volleyball")) {
      expect(last?.startsWith("האחרון: ")).toBe(count !== "1");
    }
  });

  it("finds the doubles and the seasons of three titles, newest first", () => {
    // the fixture's groups all start at 2025/26 and go back
    const { doubles, trebles } = cabinetOf(titlesPage(), "football");
    expect(doubles).toMatchObject({ count: "2", last: "האחרון: 2025/26" });
    expect(doubles?.seasons.map((season) => season.href)).toEqual([
      "/football/seasons/2025-26",
      "/football/seasons/2024-25",
    ]);
    expect(trebles).toBeNull();
    expect(cabinetOf(titlesPage(), "basketball").trebles).toEqual({
      count: "1",
      last: "2025/26",
      seasons: [
        {
          label: "2025/26",
          href: "/basketball/seasons/2025-26",
          cups: ["plate", "state_cup", "other"],
          names: "אליפות המדינה, גביע המדינה, גביע ווינר והליגה",
        },
      ],
    });
  });

  it("counts by the title's season, not by the page it is on", () => {
    const page = titlesPage();
    const [league, cup] = page.sports.find((entry) => entry.sport === "football")?.groups ?? [];
    if (league === undefined || cup === undefined) throw new Error("no football");
    league.wins = [{ label: "1966/68", slug: "1966-68" }];
    cup.wins = [{ label: "1966/67", slug: "1966-68" }];
    expect(cabinetOf(page, "football").doubles).toBeNull();
  });

  it("lists the promotions apart, linked", () => {
    const cabinet = cabinetOf(titlesPage(), "volleyball");
    expect(cabinet.total).toBe("4");
    expect(cabinet.promotions.map((win) => win.href)).toEqual([
      "/volleyball/seasons/2008-09",
      "/volleyball/seasons/1987-88",
    ]);
    expect(cabinet.promotionsText).toBe("ועוד 2 עליות ליגה, שאינן נספרות בתארים:");
  });
});

describe("the cabinet's table of contents (T119)", () => {
  it("has a place per shelf at its heading, and leaves out a section the page does not have", () => {
    const { toc, shelves, titled, doubles, trebles } = cabinetOf(titlesPage(), "football");
    expect(toc[0]?.entries.map(({ id, label }) => [id, label])).toEqual(
      shelves.map(({ id, name }) => [id, name]),
    );
    expect(titled).toBeNull();
    expect(toc.slice(1).map((part) => part.id)).toEqual(
      doubles === null && trebles === null ? [] : ["behind-heading"],
    );
  });
});

describe("promotionsText", () => {
  it("says one in the singular", () => {
    expect(promotionsText(1)).toBe("ועוד עליית ליגה אחת, שאינה נספרת בתארים:");
    expect(promotionsText(4)).toBe("ועוד 4 עליות ליגה, שאינן נספרות בתארים:");
  });
});

describe("a count of one", () => {
  it("reads right in the banner and the cabinet", () => {
    const page = titlesPage();
    const [volleyball] = page.sports.slice(2);
    if (volleyball === undefined) throw new Error("fixture");
    volleyball.count = 1;
    const group = volleyball.groups[0];
    if (group === undefined) throw new Error("fixture");
    group.wins = group.wins.slice(0, 1);
    volleyball.groups = [group];
    const [, , slide] = bannerSlides(page);
    expect(slide?.text).toContain("עם אליפות אחת ו־0 גביעי מדינה");
    const cabinet = cabinetOf(page, "volleyball");
    expect(cabinet.totalText).toBe("תואר אחד");
    expect(cabinet.lead).toBe("תואר רשמי אחד בכדורעף, גביע לכל זכייה.");
  });

  it("gives every shelf an id of its place and every title a key of its edition", () => {
    const cabinet = cabinetOf(titlesPage(), "football");
    expect(cabinet.shelves.map((shelf) => shelf.id)).toEqual(["shelf-0", "shelf-1"]);
    const keys = latestModel(
      titlesPage({ latest: [latest({ label: "1966/67" }), latest({ label: "1967/68" })] }),
    );
    expect(keys.stage?.key).not.toBe(keys.before[0]?.key);
  });
});
