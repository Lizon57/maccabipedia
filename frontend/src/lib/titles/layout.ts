// Where each shelf of a cabinet stands (T75). The cabinet is 12 columns wide from 48rem and one
// column on a phone. The two biggest shelves (the championships and the State Cup) have a row each;
// the rest share rows of 2 or 3 (a lone one has the row), so a shelf of one cup never stands in a
// row of its own beside nothing. On a phone a shelf of one or two cups is half a row, in pairs.

/** The most cups of a shelf that stands in half a row on a phone. */
export const HALF_ROW_CUPS = 2;
const BIG_SHELVES = 2;

export type PlacedShelf = {
  /** Columns of 12 from 48rem. */
  span: 12 | 6 | 4;
  /** Half a row on a phone. */
  half: boolean;
};

/** The size of each row after the big shelves: all that is left up to 3, else two. */
function rowSizes(rest: number): number[] {
  const rows: number[] = [];
  let left = rest;
  while (left > 0) {
    const take = left <= 3 ? left : 2;
    rows.push(take);
    left -= take;
  }
  return rows;
}

/** Places the shelves, given the number of cups of each in the order shown. */
export function cabinetShelves(counts: readonly number[]): PlacedShelf[] {
  const placed: PlacedShelf[] = counts.map(() => ({ span: 12, half: false }));
  const spans = rowSizes(Math.max(0, counts.length - BIG_SHELVES)).flatMap((take) =>
    Array.from({ length: take }, () => (12 / take) as 12 | 6 | 4),
  );
  spans.forEach((span, index) => {
    const shelf = placed[BIG_SHELVES + index];
    if (shelf !== undefined) shelf.span = span;
  });
  // On a phone the small shelves go in pairs; one left over has the row.
  let run: PlacedShelf[] = [];
  const close = () => {
    for (let at = 0; at + 1 < run.length; at += 2) {
      const a = run[at];
      const b = run[at + 1];
      if (a !== undefined && b !== undefined) {
        a.half = true;
        b.half = true;
      }
    }
    run = [];
  };
  counts.forEach((count, index) => {
    const shelf = placed[index];
    if (shelf === undefined) return;
    if (index >= BIG_SHELVES && count <= HALF_ROW_CUPS) run.push(shelf);
    else close();
  });
  close();
  return placed;
}
