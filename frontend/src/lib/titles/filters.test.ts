import { describe, expect, it } from "vitest";
import type { CupName, SportTitles } from "../api/types";
import { fittingTitles, parseTitlesFilters, pickTitles, titlesDrops } from "./filters";
import { cabinetModel, titlesModel } from "./model";
import { noTitled, titlesPage } from "./titles.fixtures";

const group = (name: string, cup: CupName, ...labels: string[]) => ({
  title: cup === "plate" ? ("championship" as const) : ("trophy" as const),
  name,
  cup,
  wins: labels.map((label) => ({ label, slug: label.replace("/", "-") })),
});

/** 1976/77 is a double; 2001/02 three titles with no league; 1966/67 only the cup. */
const FOOTBALL: SportTitles = {
  sport: "football",
  count: 9,
  groups: [
    group("אליפות המדינה", "plate", "2003/04", "1976/77", "1966/68"),
    group("גביע המדינה", "state_cup", "2001/02", "1976/77", "1966/67"),
    group("אלוף האלופים", "super_cup", "2001/02"),
    group("גביע הטוטו", "other", "2001/02"),
    group("גביע אסיה", "international", "1971"),
  ],
  promotions: [{ label: "1972/73", slug: "1972-73" }],
};
const left = (title: string, decade = "") => {
  const { groups, count, promotions } = pickTitles(FOOTBALL, parseTitlesFilters({ title, decade }));
  return {
    wins: groups.map(({ name, wins }) => [name, ...wins.map(({ label }) => label)]),
    count,
    promotions: promotions.length,
  };
};

describe("pickTitles", () => {
  it("leaves a title, a decade, or both", () => {
    expect(left("plate")).toEqual({
      wins: [["אליפות המדינה", "2003/04", "1976/77", "1966/68"]],
      count: 3,
      promotions: 0,
    });
    expect(left("", "1970")).toEqual({
      wins: [
        ["אליפות המדינה", "1976/77"],
        ["גביע המדינה", "1976/77"],
        ["גביע אסיה", "1971"],
      ],
      count: 3,
      promotions: 1,
    });
    expect(left("state_cup", "1960").count).toBe(1);
    expect(left("")).toMatchObject({ count: 9, promotions: 1 });
  });

  it("knows a double by the titles' own years, and three titles and more", () => {
    expect(left("double").wins).toEqual([
      ["אליפות המדינה", "1976/77"],
      ["גביע המדינה", "2001/02", "1976/77"],
      ["אלוף האלופים", "2001/02"],
      ["גביע הטוטו", "2001/02"],
    ]);
  });
});

describe("the choices", () => {
  it("drop what was never won, and count what each would leave", () => {
    expect(fittingTitles([FOOTBALL], { title: "plate", decade: 1930 })).toEqual({
      title: "plate",
      decade: null,
    });
    const [title, decade] = titlesDrops([FOOTBALL], { title: "plate", decade: 1970 });
    expect(title?.choices.map(({ value, count }) => [value, count])).toEqual([
      ["plate", "1"],
      ["state_cup", "1"],
      ["international", "1"],
      ["double", "2"],
    ]);
    expect(decade?.choices.map(({ value, count }) => [value, count])).toEqual([
      ["2000", "1"],
      ["1970", "1"],
      ["1960", "1"],
    ]);
  });
});

describe("the pages", () => {
  it("filter the portal's cards and leave its banner whole", () => {
    const page = titlesPage();
    const whole = titlesModel(page);
    const model = titlesModel(page, { title: "plate", decade: null });
    expect(model.cards.map(({ rows }) => rows.length)).toEqual([1, 1, 1]);
    expect(model.slides).toEqual(whole.slides);
  });

  it("filter a cabinet's shelves, a shelf keeping its id, and clear only their own", () => {
    const of = (query: Record<string, string>) =>
      cabinetModel(titlesPage(), "football", noTitled("football"), undefined, query);
    const model = of({ title: "state_cup", origin: "home" });
    expect(model.shelves.map(({ id }) => id)).toEqual(["shelf-1"]);
    expect(model.totalText).toBe("2 תארים");
    expect(model.clearHref).toBe("/football/titles?origin=home");
    expect(model.doubles).toEqual(of({}).doubles);
  });
});
