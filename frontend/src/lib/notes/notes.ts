// Footnotes (T103): a small number in the page, its text beside the page while the number is on the
// screen, and all of them in a list at the page's end. Knows nothing about seasons or players: a
// page names the places that have a note, in reading order, and the shared block
// (`components/ui/notes/`) shows them.

export type Note = { number: number; text: string };

/** The number of the note at each place that has one (`player-123`: 2); the sections look it up. */
export type NoteNumbers = Readonly<Record<string, number>>;

export type PageNotesModel = { notes: Note[]; at: NoteNumbers };

/** Numbers the notes from 1 in the order given, which has to be the page's reading order. */
export function numberNotes(places: readonly { place: string; text: string }[]): PageNotesModel {
  const notes = places.map(({ text }, index) => ({ number: index + 1, text }));
  const at = Object.fromEntries(places.map(({ place }, index) => [place, index + 1]));
  return { notes, at };
}

/** The ids of a note's line in the list and of its number in the page: they link to each other. */
export const noteId = (number: number): string => `note-${number}`;
export const noteRefId = (number: number): string => `note-ref-${number}`;

/** How many lines of text each note gets in the margin: fewer notes, more words. */
export function marginLines(count: number): number {
  if (count <= 1) return 6;
  if (count === 2) return 3;
  return count === 3 ? 2 : 1;
}

/** The most notes the margin holds at once. */
export const MARGIN_MAX = 5;

/** The notes the margin tells when more are on the screen than it holds: the new ones first, then
 * the last of the others; in order. */
export function marginNumbers(view: readonly number[], fresh: readonly number[]): number[] {
  const rest = view.filter((number) => !fresh.includes(number));
  const kept = [...rest, ...fresh].slice(-MARGIN_MAX);
  return kept.sort((a, b) => a - b);
}

export type NoteView = { view: readonly number[]; fresh: readonly number[] };

/** The notes on the screen after a change, and which of them are news: the ones that have just come,
 * or, when none has, the last to come while the newest of them (the one told) is still there: an older
 * one left alone is not told again. `watched` is what the browser says of each number: on the
 * screen or not. */
export function noteView(previous: NoteView, watched: ReadonlyMap<number, boolean>): NoteView {
  const view = [...watched]
    .filter(([, seen]) => seen)
    .map(([number]) => number)
    .sort((a, b) => a - b);
  const added = view.filter((number) => !previous.view.includes(number));
  if (added.length > 0) return { view, fresh: added };
  const told = previous.fresh.at(-1);
  if (told === undefined || !view.includes(told)) return { view, fresh: [] };
  return { view, fresh: previous.fresh.filter((number) => view.includes(number)) };
}
