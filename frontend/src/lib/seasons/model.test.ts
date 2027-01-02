import { describe, expect, it, vi } from "vitest";
import type { SeasonSummary } from "../api/types";
import { addressesOf } from "../pictures.fixtures";
import squadPhotos from "../season/squad-photos.json";
import { type SeasonLists, seasonsModel } from "./model";

type Changes = Partial<Omit<SeasonSummary, "season" | "record">> & {
  record?: Partial<SeasonSummary["record"]>;
};

function season(label: string, { record, ...rest }: Changes = {}): SeasonSummary {
  const start_year = Number(label.slice(0, 4));
  return {
    season: { id: start_year, label, slug: label.replace("/", "-"), start_year },
    record: {
      games: 10,
      wins: 6,
      draws: 3,
      losses: 1,
      no_result: 0,
      scored: 0,
      conceded: 0,
      clean_sheets: 0,
      ...record,
    },
    titles: [],
    league_stage: null,
    promoted: false,
    ...rest,
  };
}

const query = (params: Record<string, string>) => new URLSearchParams(params).toString();
const NO_GAMES = { games: 0, wins: 0, draws: 0, losses: 0 };
const CHAMPION = { name: "אליפות המדינה", cup: "plate", edition: null } as const;
const CUP = { name: "גביע המדינה", cup: "state_cup", edition: null } as const;
const SUPER = { name: "אלוף האלופים", cup: "super_cup", edition: null } as const;

const LISTS: SeasonLists = {
  football: [
    season("1937", { record: NO_GAMES }),
    season("1976/77", { titles: [CHAMPION, CUP] }),
    season("2021/22", { league_stage: "מקום 3" }),
    season("2024/25", { titles: [CHAMPION, CUP, SUPER], record: { games: 55, wins: 34 } }),
    season("2026/27", { record: { draws: 0, no_result: 3 } }),
  ],
  basketball: [season("1976/77", { titles: [CUP] }), season("2025/26", { record: { draws: 0 } })],
  volleyball: [season("1972/73", { promoted: true, record: NO_GAMES })],
};
const card = (label: string, decade: number, sport: "football" | "volleyball" = "football") => {
  const found = seasonsModel({ sport, decade }, LISTS).cards.find((each) => each.label === label);
  if (found === undefined) throw new Error(`no card ${label}`);
  return found;
};

describe("seasonsModel", () => {
  it("opens the newest decade, its seasons newest first", () => {
    const model = seasonsModel({}, LISTS);
    expect(model.decades.map(({ label, text, current }) => [label, text, current])).toEqual([
      ["2020", "3 תארים", true],
      ["1970", "2 תארים", false],
      ["1930", "בלי תארים", false],
    ]);
    expect(model.cards.map((each) => each.label)).toEqual(["2026/27", "2024/25", "2021/22"]);
  });

  it("opens the asked decade, and the newest for one the branch has not", () => {
    expect(seasonsModel({ decade: 1970 }, LISTS).cards.map((each) => each.key)).toEqual([
      "1976-77",
    ]);
    expect(seasonsModel({ decade: 1980 }, LISTS).decades[0]?.current).toBe(true);
  });

  it("leaves the newest decade out of its address, and keeps an asked one for a branch that has it", () => {
    const model = seasonsModel({ decade: 1970 }, LISTS);
    expect(model.decades.map((each) => each.href)).toEqual([
      "/seasons",
      "/seasons?decade=1970",
      "/seasons?decade=1930",
    ]);
    expect(model.branchHrefs).toEqual({
      football: "/seasons?decade=1970",
      basketball: "/seasons?sport=basketball&decade=1970",
      volleyball: "/seasons?sport=volleyball&decade=1970",
    });
    expect(seasonsModel({ decade: 1930 }, LISTS).branchHrefs.basketball).toBe(
      "/seasons?sport=basketball",
    );
  });

  it("lists the titles: every season, any title, the championship, the State Cup, the most won", () => {
    const { titles, drawings } = seasonsModel({ decade: 1970 }, LISTS);
    expect(titles.map(({ label, count, href, current }) => [label, count, href, current])).toEqual([
      ["כל העונות", "5", "/seasons?decade=1970", true],
      ["עם תואר", "2", "/seasons?title=any", false],
      ["אליפות המדינה", "2", `/seasons?${query({ title: CHAMPION.name })}`, false],
      ["גביע המדינה", "2", `/seasons?${query({ title: CUP.name })}`, false],
      ["אלוף האלופים", "1", `/seasons?${query({ title: SUPER.name })}`, false],
      ["דאבל ומעלה", "2", "/seasons?title=double", false],
      ["בלי תואר", "3", "/seasons?title=none", false],
    ]);
    expect(drawings).toEqual(["plate", "state_cup", "super_cup"]);
    expect(seasonsModel({ sport: "volleyball" }, LISTS).titles).toEqual([]);
  });

  it("shows a title's seasons of every year, and only its decades, counted by season", () => {
    const model = seasonsModel({ title: CHAMPION.name }, LISTS);
    expect(model.cards.map((each) => each.label)).toEqual(["2024/25", "1976/77"]);
    expect(model.found).toBe("כדורגל, אליפות המדינה, כל השנים: 2 עונות");
    const title = CHAMPION.name;
    expect(
      model.decades.map(({ label, text, href, current }) => [label, text, href, current]),
    ).toEqual([
      ["כל השנים", "2 עונות", `/seasons?${query({ title })}`, true],
      ["2020", "עונה אחת", `/seasons?${query({ title, decade: "2020" })}`, false],
      ["1970", "עונה אחת", `/seasons?${query({ title, decade: "1970" })}`, false],
    ]);
  });

  it("tells a screen reader what is open, so two choices of one size differ", () => {
    const text = (decade: number) => seasonsModel({ title: CHAMPION.name, decade }, LISTS).found;
    expect(text(2020)).toBe("כדורגל, אליפות המדינה, 2020: עונה אחת");
    expect(text(1970)).toBe("כדורגל, אליפות המדינה, 1970: עונה אחת");
    expect(seasonsModel({ decade: 1970 }, LISTS).found).toMatch(/^כדורגל, 1970: /);
    expect(seasonsModel({ sport: "basketball", decade: 1970 }, LISTS).found).toMatch(
      /^כדורסל, 1970: /,
    );
    expect(seasonsModel({ title: "any" }, LISTS).found).toMatch(/^כדורגל, עם תואר, כל השנים: /);
  });

  it("narrows a title to a decade, and opens every year for a decade without it", () => {
    const of = (decade: number) =>
      seasonsModel({ title: CHAMPION.name, decade }, LISTS).cards.map((each) => each.label);
    expect(of(1970)).toEqual(["1976/77"]);
    expect(of(1930)).toEqual(["2024/25", "1976/77"]);
  });

  it("takes a title to a branch that won it, any title to one that did not, none to one with no title", () => {
    expect(seasonsModel({ title: CUP.name, decade: 1970 }, LISTS).branchHrefs.basketball).toBe(
      `/seasons?${query({ sport: "basketball", title: CUP.name, decade: "1970" })}`,
    );
    const { branchHrefs } = seasonsModel({ title: SUPER.name }, LISTS);
    expect(branchHrefs.basketball).toBe("/seasons?sport=basketball&title=any");
    expect(branchHrefs.volleyball).toBe("/seasons?sport=volleyball");
  });

  it("counts a double by the titles' own years, and three titles with no league (T200)", () => {
    const of = (...titles: SeasonSummary["titles"]) =>
      seasonsModel(
        { title: "double" },
        {
          ...LISTS,
          football: [season("1966/68", { titles }), season("1976/77", { titles: [CHAMPION, CUP] })],
        },
      ).cards.map(({ label }) => label);
    expect(of(CHAMPION, { ...CUP, edition: "1966/67" })).toEqual(["1976/77"]);
    expect(of(CUP, SUPER, { ...SUPER, name: "גביע הטוטו" })).toEqual(["1976/77", "1966/68"]);
  });

  it("starts from the first season when the oldest come first, its decades too (T200)", () => {
    const model = seasonsModel({ sort: "old" }, LISTS);
    expect(model.decades.map(({ label, href }) => [label, href])).toEqual([
      ["1930", "/seasons?sort=old"],
      ["1970", "/seasons?decade=1970&sort=old"],
      ["2020", "/seasons?decade=2020&sort=old"],
    ]);
    expect(model.cards.map(({ label }) => label)).toEqual(["1937"]);
    expect(seasonsModel({ sort: "old", title: "any" }, LISTS).cards.map((c) => c.label)).toEqual([
      "1976/77",
      "2024/25",
    ]);
    expect(model.branchHrefs.basketball).toBe("/seasons?sport=basketball&sort=old");
  });

  it("shows no filter for a title nobody knows", () => {
    const model = seasonsModel({ title: "גביע שלא היה" }, LISTS);
    expect(model.titles[0]?.current).toBe(true);
    expect(model.cards).toHaveLength(3);
  });

  it("says how a season went: the games by result, and the league", () => {
    expect(card("2024/25", 2020)).toMatchObject({
      href: "/football/seasons/2024-25",
      short: "24/25",
      cups: [CHAMPION, CUP, SUPER],
      record: ["34 ניצחונות", "3 תיקו", "הפסד אחד"],
      place: "אלופת המדינה",
    });
    expect(card("2021/22", 2020).place).toBe("מקום 3 בליגה");
    expect(card("1972/73", 1970, "volleyball").place).toBe("עליית ליגה");
  });

  it("names no draw where there is none, and draws games with no result as the empty track", () => {
    const { parts, unknown, record, place } = card("2026/27", 2020);
    expect(parts.map(({ key }) => key)).toEqual(["win", "loss"]);
    expect(unknown).toBe(3);
    expect(record).toEqual(["6 ניצחונות", "הפסד אחד"]);
    expect(place).toBeNull();
  });

  it("says that a season has no listed game, with no bar", () => {
    const { parts, record, short } = card("1937", 1930);
    expect(parts).toEqual([]);
    expect(record).toEqual(["אין משחקים רשומים"]);
    expect(short).toBe("1937");
  });

  it("explains only the cups and colours on screen", () => {
    const football = seasonsModel({}, LISTS);
    expect(football.cups.map(({ name }) => name)).toEqual([
      "אליפות",
      "גביע המדינה",
      "אלוף האלופים",
    ]);
    expect(football.draws).toBe(true);
    expect(football.unknown).toBe(true);
    const basketball = seasonsModel({ sport: "basketball" }, LISTS);
    expect(basketball.cups).toEqual([]);
    expect(basketball.draws).toBe(false);
    expect(basketball.unknown).toBe(false);
  });

  it("counts the seasons and their photos, and no photos with no address of pictures", () => {
    // football's photos of the list: 2021/22, 2024/25 and 1976/77
    expect(seasonsModel({}, LISTS).count).toBe("5 עונות · 3 תמונות קבוצתיות");
    vi.stubEnv("PICTURES_URL", "");
    expect(seasonsModel({}, LISTS).count).toBe("5 עונות");
    expect(card("2024/25", 2020).photo).toBeNull();
  });
});

describe("the banner", () => {
  const { slides } = seasonsModel({ sport: "volleyball" }, LISTS);

  it("starts with the open branch's slide", () => {
    const { slides: basketball } = seasonsModel({ sport: "basketball" }, LISTS);
    expect(basketball.map(({ title }) => title)).toEqual(["כדורסל 2025/26", "כדורגל 2024/25"]);
  });

  it("has a slide a branch: its newest season with a photo and games; none for a branch with no games", () => {
    expect(slides.map(({ title, text, href }) => [title, text, href])).toEqual([
      [
        "כדורגל 2024/25",
        "אליפות המדינה, גביע המדינה ואלוף האלופים. 34 ניצחונות ב־55 משחקים.",
        "/football/seasons/2024-25",
      ],
      ["כדורסל 2025/26", "6 ניצחונות ב־10 משחקים.", "/basketball/seasons/2025-26"],
    ]);
  });

  it("asks for a squad photo with the start of its sha1, on the cards too", () => {
    const squads: Record<string, { file: string; sha1: string }> = squadPhotos;
    const asked = [
      ...slides.flatMap(({ photo }) => (photo === null ? [] : addressesOf(photo))),
      ...addressesOf(card("2024/25", 2020).photo ?? { src: "", srcSet: "" }),
    ];
    expect(asked.length).toBeGreaterThan(2);
    const v = squads["football-2024-25"]?.sha1.slice(0, 8);
    expect(card("2024/25", 2020).photo?.srcSet).toMatch(
      new RegExp(`/w480/seasons/squads/.+\\?v=${v} 480w, .+/w800/seasons/squads/.+\\?v=${v} 800w$`),
    );
  });
});
