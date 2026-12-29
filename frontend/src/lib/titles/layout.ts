// Where each shelf of a cabinet stands (T75). From 48rem the cabinet is 12 columns wide. The two
// biggest shelves (the championships and the State Cup) have a row each; the rest share rows of 2 or
// 3 (a lone one has the row), so a shelf of one cup never stands in a row of its own beside nothing.
// Narrower than that every shelf has the row, and folds (T108).

const BIG_SHELVES = 2;

/** Columns of 12 from 48rem. */
export type ShelfSpan = 12 | 6 | 4;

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

/** The span of each shelf, in the order shown, given how many there are. */
export function shelfSpans(count: number): ShelfSpan[] {
  const big = Array.from({ length: Math.min(count, BIG_SHELVES) }, (): ShelfSpan => 12);
  const rest = rowSizes(Math.max(0, count - BIG_SHELVES)).flatMap((take) =>
    Array.from({ length: take }, () => (12 / take) as ShelfSpan),
  );
  return [...big, ...rest];
}
