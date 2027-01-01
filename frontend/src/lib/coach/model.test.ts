import { describe, expect, it } from "vitest";
import { coachPage, coachTotals, sum } from "./coach.fixtures";
import { coachModel } from "./model";

const TODAY = "2026-12-31";
const model = (...args: Parameters<typeof coachPage>) => coachModel(coachPage(...args), TODAY);
const heads = (sport: "football" | "basketball" | "volleyball") =>
  model(8, sport).columns.map((column) => column.head);

describe("a coach's table", () => {
  const record = ["מש׳", "נצ׳", "הפ׳", "% נצ׳", "זכות", "חובה"];

  it("has draws and clean sheets in football only, then the sport's team numbers", () => {
    expect(heads("football")).toEqual([
      ...["מש׳", "נצ׳", "ת׳", "הפ׳", "% נצ׳", "זכות", "חובה", "רשת נקייה"],
      ...["בישולים", "צהובים", "אדומים"],
    ]);
    expect(heads("basketball")).toEqual([
      ...record,
      ...["אס׳", "ריב׳", "חס׳", "חט׳", "אב׳", "עב׳"],
    ]);
    expect(heads("volleyball")).toEqual(record);
    expect(model(8, "basketball").dense).toBe(true);
    expect(model(8, "football").dense).toBe(false);
  });

  it("shows an unknown result as a dash, never 0, and stars a row that misses some", () => {
    const none = model(8, "volleyball", {
      total: coachTotals("volleyball", 8, { no_result: 8, wins: 0, scored: 0, conceded: 0 }),
    });
    expect(none.total.map((cell) => cell.text)).toEqual(["8", "–", "–", "–", "–", "–"]);
    const some = model(8, "volleyball", {
      total: coachTotals("volleyball", 8, { no_result: 1, wins: 7 }),
    });
    expect(some.total.map((cell) => cell.star === true)).toEqual([
      ...[false, true, true, true, true, true],
    ]);
    expect(some.notes).toContain("* משחק אחד בלי תוצאה ידועה");
  });

  it("explains the team numbers' star and dash in each sport's own words", () => {
    const total = coachTotals("basketball", 8);
    if (total.basketball) total.basketball.blocks = sum(3, true);
    const basketball = model(8, "basketball", { total }).notes;
    expect(basketball).toHaveLength(1);
    expect(basketball[0]).toContain("חסימות, חטיפות, איבודים ועבירות");

    const football = coachTotals("football", 8);
    if (football.football) football.football.red = sum(1, true);
    expect(model(8, "football", { total: football }).notes[0]).toContain("בישולים או הכרטיסים");
    expect(model(8, "football").notes).toEqual([]);
  });
});

describe("a coach's strip and details", () => {
  it("tells a coach of one game by its result and score", () => {
    const one = model(1);
    expect(one.hero.strip.map((stat) => stat.label)).toEqual(["תוצאה", "שערים", "תארים"]);
    expect(one.hero.strip[1]?.value?.text).toBe("2:1");
    expect(one.career).toBe(false);
    expect(one.notes).toEqual([]);
  });

  it("has a draws fact in football only", () => {
    const labels = (sport: "football" | "basketball") =>
      model(8, sport).hero.strip.map((stat) => stat.label);
    expect(labels("football")).toEqual(["ניצחונות", "תיקו", "הפסדים", "שערים", "תארים"]);
    expect(labels("basketball")).toEqual(["ניצחונות", "הפסדים", "נקודות", "תארים"]);
  });

  it("opens his wins in the search of his branch", () => {
    const { id } = coachPage(8).person;
    expect(model(8, "basketball").hero.strip[0]?.href).toBe(
      `/games?sport=basketball&coach=${id}&result=win#results`,
    );
  });

  it("leaves out what is not known, and gives the dead no age", () => {
    expect(model(8).details.map((detail) => detail.label)).toEqual(["תפקיד", "תאריך לידה"]);
    const dead = model(8, "football", { death_date: "1983" }).details;
    expect(dead.map((detail) => detail.value)).toEqual(["מאמן ראשי", "4 במרץ 1950", "1983"]);
  });

  it("leads nowhere from its crumbs yet", () => {
    expect(model(8).hero.crumbs.map((crumb) => crumb.href)).toEqual([null, null]);
  });
});

describe("a coach's games and high points", () => {
  it("asks for the whole list only when there is more than came", () => {
    expect(model(8).games.address).toBeNull();
    expect(model(12).games.address).toBe("/api/coaches/7/games");
  });

  it("says the debut was won, and names the first win of a volleyball coach", () => {
    const [stop] = coachPage(8).moments;
    if (stop === undefined) throw new Error("no moment in the fixture");
    const words = (result: "win" | "loss", events: typeof stop.events) =>
      model(8, "volleyball", { moments: [{ game: { ...stop.game, result }, events }] })
        .moments?.stops[0]?.label.map((part) => part.text)
        .join("");
    expect(words("win", ["debut", "title"])).toContain("הבכורה והניצחון הראשון");
    expect(words("loss", ["debut"])).toBe("הבכורה");
    expect(words("win", ["first_win"])).toBe("הניצחון הראשון");
  });

  it("stars a best game of a stat that some games miss, with its note", () => {
    const best = model(8, "basketball").best;
    expect(best?.items.map((item) => [item.value, item.star])).toEqual([["34", true]]);
    expect(best?.note).not.toBeNull();
    expect(model(8, "football").best).toBeNull();
  });
});
