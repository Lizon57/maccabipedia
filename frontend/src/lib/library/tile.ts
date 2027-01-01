// An item of the library as a tile (T194): on the shelves and under an item's page.
import type { LibraryRow } from "../api/types";
import { paths } from "../routes";
import type { TileModel } from "../tile";
import type { CoverOf } from "./words";

export type LibraryTile = TileModel & {
  /** The small copy of the cover; null: we hold none. */
  cover: { src: string; position: string } | null;
};

export function libraryTile(row: LibraryRow, coverOf: CoverOf): LibraryTile {
  const cover = coverOf(row.wiki_page_id);
  return {
    id: row.id,
    name: row.name,
    href: paths.libraryItem(row.id),
    badges: [],
    line: row.writers === null ? [] : [row.writers],
    numbers: [],
    fact: null,
    side: { top: null, foot: row.year === null ? null : [{ ltr: String(row.year) }] },
    cover: cover === null ? null : { src: cover.small.src, position: cover.position },
  };
}
