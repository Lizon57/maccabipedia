import { describe, expect, it } from "vitest";
import type { PlayerPage } from "../api/types";
import { coverOf, row } from "../library/library.fixtures";
import { playerModel } from "./model";
import { goalkeeper, guard, hitter, season, striker, totals } from "./player.fixtures";

const TODAY = "2026-12-24";
/** The facts strip by label. */
const strip = (page = striker()) => {
  const facts = new Map(playerModel(page, TODAY).hero.strip.map((s) => [s.label, s.value]));
  return (label: string) => facts.get(label);
};
const only = <T>(list: readonly T[]): T => {
  const [one] = list;
  if (one === undefined) throw new Error("empty list");
  return one;
};

describe("playerModel hero", () => {
  const model = playerModel(striker(), TODAY);
  it("counts appearances and seasons", () => {
    expect(model.hero.count).toBe("309");
    expect(model.hero.word).toBe("הופעות");
    expect(model.hero.accent).toBe("5 עונות במכבי"); // 2 + 3 seasons
    expect(model.hero.crumbs.map((c) => c.label)).toEqual(["כדורגל", "כל השחקנים"]);
    expect(model.hero.crumbs[1]?.href).toBe("/players?tab=all");
  });
  it("says one appearance and one season in the singular", () => {
    const one = playerModel(
      striker({ total: totals({ games: 1 }), periods: [only(striker().periods)] }),
      TODAY,
    );
    expect(one.hero.word).toBe("הופעה");
    expect(one.hero.accent).toBe("2 עונות במכבי");
    const single = striker({
      periods: [{ ...only(striker().periods), seasons: [season("2013/14")] }],
    });
    expect(playerModel(single, TODAY).hero.accent).toBe("עונה אחת במכבי");
  });
  it("lists his icons in the squad's order", () => {
    expect(model.hero.icons).toEqual(["captain", "home"]);
  });
  it("writes the football strip: goals, goals a game, assists, wins with its percent, titles", () => {
    // 207 / 309 = 0.670; 195 / 309 = 63.1%; 3 + 1 title seasons
    expect(model.hero.strip.map((s) => s.label)).toEqual([
      "שערים",
      "שערים למשחק",
      "בישולים",
      "ניצחונות",
      "תארים",
    ]);
    expect(strip()("שערים")).toEqual({ text: "207" });
    expect(strip()("שערים למשחק")).toEqual({ text: "0.67" });
    expect(strip()("ניצחונות")).toEqual({ text: "195 (63%)", ltr: true });
    expect(strip()("תארים")).toEqual({ text: "4" });
  });
  it("gives a goalkeeper clean sheets and starts instead of goals", () => {
    const labels = playerModel(goalkeeper(), TODAY).hero.strip.map((s) => s.label);
    expect(labels).toEqual(["רשתות נקיות", "בהרכב", "בישולים", "ניצחונות", "תארים"]);
    expect(strip(goalkeeper())("רשתות נקיות")).toEqual({ text: "9" });
  });
  it("leaves clean sheets and starts out of the strip, and dashes the table, when no lineup says who started (T73)", () => {
    const page = goalkeeper();
    const football = { ...page.total.football, starts: null, clean_sheets: null };
    const unknown = playerModel(
      { ...page, total: { ...page.total, football } } as PlayerPage,
      TODAY,
    );
    // a fact with no value is not drawn
    const shown = unknown.hero.strip.filter((fact) => fact.value !== null).map((s) => s.label);
    expect(shown).toEqual(["בישולים", "ניצחונות", "תארים"]);
    const heads = unknown.columns.map((c) => c.head);
    expect(unknown.total[heads.indexOf("בהרכב")]?.text).toBe("–");
    expect(unknown.total[heads.indexOf("רשתות נקיות")]?.text).toBe("–");
    expect(unknown.notes).toContain("קו (–) מסמן נתון שלא ידוע.");
  });
  it("gives basketball and volleyball their own strips", () => {
    expect(playerModel(guard(), TODAY).hero.strip.map((s) => s.label)).toEqual([
      "נקודות",
      "נקודות למשחק",
      "אסיסטים",
      "ניצחונות",
      "תארים",
    ]);
    expect(playerModel(hitter(), TODAY).hero.strip.map((s) => s.label)).toEqual([
      "נקודות",
      "נקודות למשחק",
      "שיא במשחק",
      "ניצחונות",
      "תארים",
    ]);
  });
  it("stars a points sum over the known games only, and counts a game with the known ones", () => {
    // 300 points in 30 of 36 games: 10.0 a game
    expect(strip(hitter())("נקודות")).toEqual({ text: "300", star: true });
    expect(strip(hitter())("נקודות למשחק")).toEqual({ text: "10.0" });
  });
  it("gives a null assists total no value in the strip, so it does not show", () => {
    const page = guard();
    const basketball = { ...page.total.basketball, assists: null } as NonNullable<
      typeof page.total.basketball
    >;
    expect(strip({ ...page, total: { ...page.total, basketball } })("אסיסטים")).toBeNull();
  });
  it("reads an unknown total as unknown, not 0", () => {
    const page = hitter();
    const unknown = { ...page, total: { ...page.total, scored: null, scored_games: 0 } };
    expect(strip(unknown)("נקודות")).toBeNull();
    expect(strip(unknown)("נקודות למשחק")).toBeNull();
  });
});

describe("playerModel details", () => {
  const detail = (page = striker()) => {
    const all = new Map(playerModel(page, TODAY).details.map((d) => [d.label, d.value]));
    return (label: string) => all.get(label);
  };
  const labels = (page: PlayerPage) => playerModel(page, TODAY).details.map((d) => d.label);
  it("writes the birth with the age on Israel's today", () => {
    // 25 July 1987, today 24 December 2026: 39
    expect(detail()("תאריך לידה")).toBe("25 ביולי 1987 (39)");
    expect(detail()("עמדה")).toBe("התקפה");
    expect(detail()("מקום לידה")).toBe("ראשון לציון, ישראל");
    expect(detail()("גובה")).toBe("1.80 מ׳");
    expect(detail()("רגל חזקה")).toBe("ימין");
    expect(detail()("מספרי חולצה")).toBe("7, 9");
  });
  it("has no age for a dead player, an over-100 age or a year only", () => {
    expect(detail(striker({ death_date: "2020-01-02" }))("תאריך לידה")).toBe("25 ביולי 1987");
    expect(detail(striker({ birth_date: "1909-03-04" }))("תאריך לידה")).toBe("4 במרץ 1909");
    expect(detail(striker({ birth_date: "1909" }))("תאריך לידה")).toBe("1909");
  });
  it("leaves out a detail the data lacks, never says לא ידוע", () => {
    const bare = labels(
      striker({
        position: null,
        birth_date: null,
        birth_city: null,
        birth_country: null,
        height_cm: null,
        foot: null,
        numbers: [],
      }),
    );
    expect(bare).toEqual([]);
    expect(detail(striker({ birth_city: null }))("מקום לידה")).toBe("ישראל");
    expect(detail(striker({ numbers: [10] }))("מספר חולצה")).toBe("10");
  });
  it("shows a basketball 0 as the number it is", () => {
    expect(detail(guard())("מספר חולצה")).toBe("0");
    expect(detail(guard())("גובה")).toBe("1.91 מ׳");
  });
});

describe("playerModel periods", () => {
  it("writes one period as text, and several as pills with the last open to today", () => {
    expect(playerModel(goalkeeper(), TODAY).periods).toEqual({
      label: "במכבי",
      items: [{ text: "אוגוסט 2020 – היום", ltr: false }],
      several: false,
    });
    expect(playerModel(striker(), TODAY).periods).toEqual({
      label: "2 תקופות במכבי",
      items: [
        { text: "01.2013 – 05.2016", ltr: true },
        { text: "08.2022 – 05.2025", ltr: true },
      ],
      several: true,
    });
    expect(playerModel(hitter(), TODAY).periods.items.at(-1)).toEqual({
      text: "10.2019 – היום",
      ltr: false,
    });
  });
  it("writes a finished single period as a span of months", () => {
    const page = guard();
    expect(playerModel(page, TODAY).periods.items).toEqual([
      { text: "אוקטובר 2011 – מאי 2012", ltr: false },
    ]);
  });
});

describe("playerModel titles and legend", () => {
  it("counts the titles, with a count only for a title won more than once", () => {
    const { titles } = playerModel(striker(), TODAY);
    expect(titles?.heading).toBe("4 תארים");
    expect(titles?.rows).toEqual([
      {
        key: "championship|אליפות",
        count: 3,
        name: "אליפות",
        seasons: [
          { label: "2013/14", href: "/football/seasons/2013-14" },
          { label: "2015/16", href: "/football/seasons/2015-16" },
          { label: "2023/24", href: "/football/seasons/2023-24" },
        ],
      },
      {
        key: "trophy|גביע המדינה",
        count: null,
        name: "גביע המדינה",
        seasons: [{ label: "2014/15", href: null }],
      },
    ]);
  });
  it("has no titles card without titles", () => {
    expect(playerModel(goalkeeper(), TODAY).titles).toBeNull();
  });
  it("lists the icons he has and the trophy when he won something", () => {
    expect(playerModel(striker(), TODAY).legend.map((i) => i.label)).toEqual([
      "קפטן",
      "שחקן בית",
      "תואר",
    ]);
    expect(playerModel(goalkeeper(), TODAY).legend).toEqual([]);
  });
});

describe("playerModel career table", () => {
  const model = playerModel(striker(), TODAY);
  it("turns the periods round, with a grey row above each when there are several", () => {
    expect(
      model.periodSeasons.flatMap(({ period, seasons }) => [
        period?.label,
        ...seasons.map((season) => season.label),
      ]),
    ).toEqual([
      "תקופה שנייה",
      "2024/25",
      "2023/24",
      "2022/23",
      "תקופה ראשונה",
      "2015/16",
      "2013/14",
    ]);
    expect(model.periodSeasons[0]?.period).toMatchObject({ years: "2022–2025", yearsLtr: true });
  });
  it("has no period row for one period, and the newest season alone starts open", () => {
    const one = playerModel(goalkeeper(), TODAY);
    expect(one.periodSeasons.map(({ period, seasons }) => [period, seasons.length])).toEqual([
      [null, 1],
    ]);
    const open = model.periodSeasons.flatMap(({ seasons }) => seasons.map((season) => season.open));
    expect(open).toEqual([true, false, false, false, false]);
  });
  it("keeps the captain, the title count and a link in each season row", () => {
    const row = model.periodSeasons[0]?.seasons[0];
    expect(row).toMatchObject({ label: "2024/25", captain: true, titles: 3 });
    expect(row?.href).toMatch(/^\/football\/seasons\/2024-25$/);
    expect(row?.rows.map((r) => r.label)).toEqual(["ליגת העל", "גביע המדינה", "הליגה האירופית"]);
  });
  it("shows football columns: 3 results, goals bold, per game with two decimals", () => {
    expect(model.columns.map((c) => c.head)).toEqual([
      "מש׳",
      "בהרכב",
      "שערים",
      "פנדלים",
      "למשחק",
      "בישולים",
      "צהובים",
      "אדומים",
      "נצ׳",
      "ת׳",
      "הפ׳",
    ]);
    expect(model.columns.filter((c) => c.strong).map((c) => c.head)).toEqual(["שערים"]);
    expect(model.total.map((c) => c.text)).toEqual([
      "309",
      "8",
      "207",
      "1",
      "0.67",
      "2",
      "1",
      "0",
      "195",
      "70",
      "44",
    ]);
  });
  it("swaps goals for clean sheets, and drops penalties and per game, for a goalkeeper", () => {
    const gk = playerModel(goalkeeper(), TODAY);
    expect(gk.columns.map((c) => c.head)).toEqual([
      "מש׳",
      "בהרכב",
      "רשתות נקיות",
      "בישולים",
      "צהובים",
      "אדומים",
      "נצ׳",
      "ת׳",
      "הפ׳",
    ]);
    expect(gk.total.map((c) => c.text)).toEqual(["20", "20", "9", "1", "2", "0", "12", "5", "3"]);
  });
  it("has the kinds in the tab order with their competitions, and the opponents' note", () => {
    expect(model.kinds.map((k) => k.label)).toEqual(["ליגה", "גביע", "בינלאומי"]);
    expect(model.kinds[0]?.rows.map((r) => r.label)).toEqual(["ליגת העל"]);
    expect(model.opponents.map((o) => o.label)).toEqual(["הפועל תל אביב", "בית״ר ירושלים"]);
    expect(model.opponents.map((o) => o.href)).toEqual([
      "/football/opponents/20",
      "/football/opponents/21",
    ]);
    expect(model.opponentsNote).toBe("2 היריבות עם הכי הרבה משחקים, מתוך 41");
    expect(playerModel(goalkeeper(), TODAY).opponentsNote).toBeNull();
  });
  it("adds the volleyball star note once, and the basketball note for partly recorded stats", () => {
    // the volleyball table has a "–" too, so the dash line follows the star (T73)
    expect(playerModel(hitter(), TODAY).notes).toEqual([
      "* בחלק מהמשחקים לא נרשמו כל הנקודות: הסכום הוא של מה שנרשם, והממוצע הוא רק של המשחקים שנרשמו.",
      "קו (–) מסמן נתון שלא ידוע.",
    ]);
    expect(playerModel(guard(), TODAY).notes).toEqual([
      "* בחלק מהמשחקים לא נרשמו כל הנקודות: הסכום הוא של מה שנרשם, והממוצע הוא רק של המשחקים שנרשמו.",
      "קליעות, ריבאונדים, אסיסטים וחטיפות לא נרשמו בכל המשחקים, והסכום הוא של מה שנרשם. קו (–) מסמן נתון שנרשם בפחות ממחצית המשחקים.",
    ]);
    expect(model.notes).toEqual([]);
  });
});

describe("football notes under the table (T32)", () => {
  const withTotal = (over: Parameters<typeof totals>[0]) => {
    const page = striker();
    return playerModel({ ...page, total: totals(over) }, TODAY).notes;
  };
  const known = { starts: 8, penalties: 1, assists: 2, yellow: 1, red: 0, clean_sheets: 0 };
  it("says nothing when every number is known", () => {
    expect(withTotal({ games: 10 })).toEqual([]);
  });
  it("explains the star alone when only a star is in the table", () => {
    const notes = withTotal({ games: 10, scored: 4, scored_games: 6 });
    expect(notes).toEqual([
      "* בחלק מהמשחקים לא נרשמו כל השערים, הבישולים או הכרטיסים, והמספר הוא של מה שנרשם.",
    ]);
  });
  it("explains the dash alone when only a dash is in the table", () => {
    const notes = withTotal({
      games: 10,
      football: {
        ...known,
        assists: null,
        yellow: null,
        red: null,
        assist_games: 0,
        card_games: 0,
      },
    });
    expect(notes).toEqual(["קו (–) מסמן נתון שלא ידוע."]);
  });
});

describe("playerModel library", () => {
  it("has the items that name the player, each with its cover and its page (T196)", () => {
    const page = { ...striker(), library: [row({ id: 7, name: "ספר" })] };
    expect(playerModel(page, TODAY, coverOf).library).toMatchObject([{ href: "/library/7" }]);
    expect(playerModel(striker(), TODAY).library).toEqual([]);
  });
});
