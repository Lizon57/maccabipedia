// The career table's cells and columns, for any page of a career (T29, T135). A cell is plain
// text; "–" is an unknown number, never 0 (a 0 is a real 0).
import { formatNumber } from "../format";

/** A table cell. `star`: a sum of the known games only; `ltr`: a made / tried pair, read left to
 * right. */
export type Cell = { text: string; star?: boolean; ltr?: boolean };

/** What the table draws of a column. */
export type ColumnHead = {
  key: string;
  /** The short heading, and its full name (the heading's `title`). */
  head: string;
  full: string;
  /** The column the table is about (goals, points, clean sheets, wins): bold. */
  strong: boolean;
};

/** A column and how it reads a row's totals. */
export type ColumnDef<T> = ColumnHead & { cell: (totals: T) => Cell };

export const UNKNOWN_CELL: Cell = { text: "–" };

export const numberCell = (value: number | null | undefined): Cell =>
  value === null || value === undefined ? UNKNOWN_CELL : { text: formatNumber(value) };

export function column<T>(
  key: string,
  stat: readonly [string, string],
  cell: ColumnDef<T>["cell"],
  strong = false,
): ColumnDef<T> {
  return { key, head: stat[0], full: stat[1], strong, cell };
}

export function cellsOf<T>(columns: readonly ColumnDef<T>[], totals: T): Cell[] {
  return columns.map((c) => c.cell(totals));
}
