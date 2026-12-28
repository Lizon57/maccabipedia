import { describe, expect, it } from "vitest";
import { songNotes } from "./notes";
import { fullSong, plainSong, run } from "./song.fixtures";

describe("songNotes", () => {
  it("numbers the sources on from the notes of the lines", () => {
    const { notes, offset } = songNotes(fullSong());
    expect(notes.map(({ number, text, placed }) => [number, text, placed])).toEqual([
      [1, "הסבר לשורה", true],
      [2, "הערה בלי שורה", false],
      [3, "מקור ראשון", true],
    ]);
    expect(offset).toBe(2);
  });

  it("gives the anchor to the first mark of a source only, and none to a source with no mark", () => {
    const mark = run("", { source: 1 });
    const page = {
      ...fullSong(),
      about: [[run("א"), mark], [run("", { source: 1 })]],
      sources: [[run("ראשון")], [run("שני")]],
    };
    const { notes, first } = songNotes(page);
    expect([...first]).toEqual([mark]);
    expect(notes.slice(2).map((note) => note.placed)).toEqual([true, false]);
  });

  it("is empty for a song with neither", () => {
    expect(songNotes(plainSong()).notes).toEqual([]);
  });
});
