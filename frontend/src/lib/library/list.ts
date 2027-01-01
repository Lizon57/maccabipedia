// The library page's view-model (T194): the banner, the two branches and the chosen one's shelves.
// Pure.
import type { LibraryRow, LibraryShelf } from "../api/types";
import type { BannerSlide } from "../banner-slide";
import { parseSport } from "../params";
import { bannerPicture } from "../pictures";
import { paths } from "../routes";
import { type LibraryTile, libraryTile } from "./tile";
import {
  bannerText,
  type CoverOf,
  LIBRARY_TITLE,
  type LibrarySport,
  SHELF_TITLE,
  SHELVES,
} from "./words";

/** The branch of `?sport=`; anything else is football. */
export function parseLibrarySport(value: string | string[] | undefined): LibrarySport {
  const asked = parseSport((Array.isArray(value) ? value[0] : value) ?? "");
  return asked === "basketball" ? asked : "football";
}

/** The collage's stored width. */
const COLLAGE_WIDTH = 1280;

export type LibraryModel = {
  sport: LibrarySport;
  slides: BannerSlide[];
  counts: Record<LibrarySport, number>;
  /** Only the shelves the branch has something on. */
  shelves: { key: LibraryShelf; title: string; tiles: LibraryTile[] }[];
};

function slide(rows: readonly LibraryRow[]): BannerSlide {
  const years = rows.flatMap((row) => (row.year === null ? [] : [row.year]));
  const files = bannerPicture("library/banner/collage.webp", COLLAGE_WIDTH);
  return {
    key: "library",
    title: LIBRARY_TITLE,
    text: bannerText(
      rows.length,
      years.length === 0 ? null : Math.min(...years),
      years.length === 0 ? null : Math.max(...years),
    ),
    button: null,
    href: paths.library(),
    photo: files === null ? null : { ...files, focus: "center" },
    credit: null,
  };
}

/** `rows`: both branches', newest first. */
export function libraryModel(
  rows: readonly LibraryRow[],
  sport: LibrarySport,
  coverOf: CoverOf,
): LibraryModel {
  const branch = rows.filter((row) => row.sport === sport);
  const count = (of: LibrarySport) => rows.filter((row) => row.sport === of).length;
  return {
    sport,
    slides: [slide(rows)],
    counts: { football: count("football"), basketball: count("basketball") },
    shelves: SHELVES.flatMap((key) => {
      const tiles = branch
        .filter((row) => row.shelf === key)
        .map((row) => libraryTile(row, coverOf));
      return tiles.length === 0 ? [] : [{ key, title: SHELF_TITLE[key], tiles }];
    }),
  };
}
