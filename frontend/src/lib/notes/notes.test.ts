import { describe, expect, it } from "vitest";
import { marginNumbers, noteView, numberNotes } from "./notes";
import { gameNotes, seasonNotes } from "./placeholder";

describe("numberNotes", () => {
  it("numbers the notes in the order given and finds each by its place", () => {
    const { notes, at } = numberNotes([
      { place: "coach", text: "א" },
      { place: "table", text: "ב" },
    ]);
    expect(notes).toEqual([
      { number: 1, text: "א" },
      { number: 2, text: "ב" },
    ]);
    expect(at).toEqual({ coach: 1, table: 2 });
    expect(at["no-such-place"]).toBeUndefined();
  });
});

describe("noteView", () => {
  const none = { view: [], fresh: [] };

  it("tells the notes on the screen in order, and only the new ones as new", () => {
    const watched = new Map([
      [3, true],
      [1, false],
      [2, true],
    ]);
    expect(noteView({ view: [2], fresh: [2] }, watched)).toEqual({ view: [2, 3], fresh: [3] });
  });

  it("tells a note that left and came back as new again", () => {
    expect(noteView({ view: [1], fresh: [1] }, new Map([[1, false]]))).toEqual(none);
    expect(noteView(none, new Map([[1, true]]))).toEqual({ view: [1], fresh: [1] });
  });

  it("does not tell an old note again when the newer one it came with leaves", () => {
    const both = { view: [1, 2], fresh: [1, 2] };
    const only = (number: number) =>
      new Map([
        [1, number === 1],
        [2, number === 2],
      ]);
    expect(noteView(both, only(1))).toEqual({ view: [1], fresh: [] });
    expect(noteView(both, only(2))).toEqual({ view: [2], fresh: [2] });
  });
});

it("keeps five notes in the margin, the new ones always among them", () => {
  expect(marginNumbers([1, 2, 3], [2])).toEqual([1, 2, 3]);
  expect(marginNumbers([1, 2, 3, 4, 5, 6, 7], [1])).toEqual([1, 4, 5, 6, 7]);
  // the pressed one always shows, or the press would do nothing
  expect(marginNumbers([1, 2, 3, 4, 5, 6, 7], [3, 4, 5, 6, 7], 2)).toEqual([2, 4, 5, 6, 7]);
});

describe("the sample notes", () => {
  it("are none on a season with nothing to stand at", () => {
    expect(seasonNotes(null, null, [])).toEqual({ notes: [], at: {} });
  });

  it("skip an unknown coach and an unnamed player, so no number is missing from the page", () => {
    const row = (line: number, placeholder = false) => ({ line, placeholder });
    const { notes, at } = gameNotes([
      { side: "maccabi", coach: null, rows: [row(1), row(2, true), row(3)] },
      { side: "opponent", coach: "מאמן", rows: [row(20)] },
    ]);
    expect(at).toEqual({ "row-maccabi-3": 1, "coach-opponent": 2 });
    expect(notes.map((note) => note.number)).toEqual([1, 2]);
  });
});
