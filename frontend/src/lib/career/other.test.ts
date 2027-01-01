import { describe, expect, it } from "vitest";
import type { CareerSummary } from "../api/types";
import { otherCareerModel } from "./other";

const person = { id: 7, name: "איש לדוגמה", placeholder: false, has_page: true };
const span = (first_game: string, last_game: string, current = false) => ({
  first_game,
  last_game,
  current,
});
const summary = (over: Partial<CareerSummary> = {}): CareerSummary => ({
  games: 172,
  titles: 2,
  periods: [span("2002-08-10", "2005-12-04")],
  ...over,
});

describe("the card to the other page (T171)", () => {
  it("says what he did there, when, and his titles", () => {
    expect(otherCareerModel(person, "coach", summary())).toEqual({
      href: "/coaches/7",
      count: "172",
      word: "משחקים",
      title: "איש לדוגמה גם אימן את מכבי",
      facts: [
        { text: "אוגוסט 2002 – דצמבר 2005", ltr: false },
        { text: "2 תארים", ltr: false },
      ],
      go: "לעמוד המאמן",
    });
  });

  it("speaks of one still there in the present, and leaves out titles he does not have", () => {
    const periods = [span("2007-10-28", "2007-12-20"), span("2022-09-20", "2026-12-23", true)];
    const card = otherCareerModel(person, "player", summary({ games: 1, titles: 0, periods }));
    expect(card).toMatchObject({
      href: "/players/7",
      word: "הופעה",
      title: "איש לדוגמה גם משחק במכבי",
      facts: [
        { text: "10.2007 – 12.2007", ltr: true },
        { text: "09.2022 – היום", ltr: false },
      ],
    });
  });

  it("says three periods and more by their number and years", () => {
    const periods = [
      span("1969-10-01", "1972-05-01"),
      span("1976-01-01", "1980-03-01"),
      span("1995-11-01", "1996-05-01"),
    ];
    expect(otherCareerModel(person, "coach", summary({ periods }))?.facts.slice(0, 2)).toEqual([
      { text: "3 תקופות", ltr: false },
      { text: "1969–1996", ltr: true },
    ]);
  });

  it("is not there for one with one page", () => {
    expect(otherCareerModel(person, "coach", null)).toBeNull();
  });
});
