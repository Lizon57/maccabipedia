// The numbers of the career's rows as small data (T130). Next sends every server-drawn block twice
// (as HTML, and as data for the browser): a row of drawn cells is big, its numbers are small. The
// server still draws every cell into the HTML, closed rows too.
// The browser imports this file: types only from the model.
import type { Cell } from "./columns";
import type { SubRow } from "./model";

/** The numbers of a row as they are read, a "*" after a sum of the known games only. `ltr` is not
 * sent: `CellText` reads every number left to right. */
export type PackedCells = readonly string[];
export type PackedRow = readonly [label: string, cells: PackedCells];

export const packCells = (cells: readonly Cell[]): PackedCells =>
  cells.map(({ text, star }) => (star === true ? `${text}*` : text));

export const packRows = (rows: readonly SubRow[]): readonly PackedRow[] =>
  rows.map((row) => [row.label, packCells(row.cells)]);

/** A packed number back into the table's cell. */
export const unpackCell = (packed: string): Cell =>
  packed.endsWith("*") ? { text: packed.slice(0, -1), star: true } : { text: packed };
