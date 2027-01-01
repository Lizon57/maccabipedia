import { describe, expect, it } from "vitest";
import { libraryItemModel } from "./item";
import { coverOf, page } from "./library.fixtures";

const career = {
  games: 49,
  titles: 3,
  periods: [{ first_game: "1947-01-01", last_game: "1954-01-01", current: false }],
};

describe("libraryItemModel", () => {
  it("says a book's kind, writer, pages and facts, and leads to the player", () => {
    const model = libraryItemModel(
      page({ person: { id: 7, name: "שחקן", page: "player", career } }),
      coverOf,
    );
    expect(model.accent).toBe("ספר · ביוגרפיה");
    expect(model.by).toBe("מאת כותב");
    expect(model.length).toEqual({ count: "190", word: "עמודים" });
    expect(model.facts.map((fact) => [fact.label, fact.value])).toEqual([
      ["על", "שחקן"],
      ["יצא לאור", "1990"],
      ["הוצאה", "הוצאה"],
    ]);
    expect(model.card).toMatchObject({ href: "/players/7", word: "הופעות", title: "שחקן במכבי" });
    expect(model.facts[0]?.href).toBe("/players/7");
  });

  it("leaves out what is not known: writer, length and publisher have no line", () => {
    const model = libraryItemModel(
      page({ writers: null, length: null, publisher: null, year: null, wiki_page_id: 9 }),
      coverOf,
    );
    expect(model).toMatchObject({ by: null, length: null, facts: [], cover: null, card: null });
    expect(model.about).toBeNull();
    expect(model.more).toBeNull();
  });

  it("says a film as a film, in minutes, and leads to its season", () => {
    const model = libraryItemModel(
      page({
        kind: "film",
        shelf: "season",
        sport: "basketball",
        writers: null,
        directors: "במאי",
        length: 64,
        description: [{ kind: "paragraph", runs: [], speaker: null }],
        season: { label: "1987/88", slug: "1987-88", games: 54, titles: 1 },
      }),
      coverOf,
    );
    expect(model.accent).toBe("סרט · סקירת עונה");
    expect(model.length).toEqual({ count: "64", word: "דקות" });
    expect(model.about?.title).toBe("על הסרט");
    expect(model.facts.map((fact) => fact.value)).toEqual([
      "עונת 1987/88",
      "במאי",
      "1990",
      "הוצאה",
    ]);
    expect(model.card).toMatchObject({
      href: "/basketball/seasons/1987-88",
      count: "54",
      word: "משחקים",
      title: "עונת 1987/88",
      go: "לעמוד העונה",
    });
  });
});
