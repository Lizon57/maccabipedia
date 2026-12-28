// A song's notes as the site's footnotes (T103): the notes on lines of the words, then the sources
// of "על השיר", numbered on from them, so that a page has one list and one run of numbers.
import type { SongPage, TextRun } from "@/lib/api/types";

export type SongNote = {
  number: number;
  text: string;
  runs: readonly TextRun[];
  /** Whether a number in the page leads to it: a note on words the song does not have has none. */
  placed: boolean;
};

export type SongNotes = {
  notes: SongNote[];
  /** The source marks that carry the note's anchor: the first of each source, as an id is unique. */
  first: ReadonlySet<TextRun>;
  /** What to add to a source's own number. */
  offset: number;
};

const plain = (runs: readonly TextRun[]) => runs.map((run) => run.text).join("");

export function songNotes(page: SongPage): SongNotes {
  const lines = new Set(page.stanzas.flat().flatMap((line) => line.notes));
  const seen = new Set<number>();
  const first = new Set<TextRun>();
  for (const run of page.about.flat()) {
    if (run.source === null || seen.has(run.source)) continue;
    seen.add(run.source);
    first.add(run);
  }
  const offset = page.line_notes.length;
  const notes = [
    ...page.line_notes.map(({ number, runs }) => ({ number, runs, placed: lines.has(number) })),
    ...page.sources.map((runs, index) => ({
      number: offset + index + 1,
      runs,
      placed: seen.has(index + 1),
    })),
  ];
  return { notes: notes.map((note) => ({ ...note, text: plain(note.runs) })), first, offset };
}
