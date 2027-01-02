// The library's own words (T194), and what its two models are given.
import type { LibraryShelf, Sport } from "../api/types";
import type { Picture } from "../collectibles/picture";
import { formatNumber } from "../format";

export type Cover = { small: Picture; large: Picture; position: string };

/** The stored cover of an item, by its wiki page ID. */
export type CoverOf = (pageId: number) => Cover | null;

export const LIBRARY_LABEL = "ספריה";
export const LIBRARY_TITLE = "הספריה הצהובה";
/** Over the items about a person or a season, on their own pages (T196). */
export const FROM_LIBRARY_TITLE = "מהספריה הצהובה";
export const LIBRARY_DESCRIPTION =
  "ספרים וסרטים על מכבי תל אביב: ביוגרפיות, ספרים על המועדון וסקירות עונה";
export const LIBRARY_BANNER_LABEL = "באנר הספריה";
export const LIBRARY_WAIT_TEXT = "טוען את הספריה";
export const LIBRARY_FAIL_TITLE = "הספריה לא נטענה";
export const SPORT_LEGEND = "ענף";

/** The branches the library has. Here, as the box in the browser reads them. */
export const LIBRARY_SPORTS = ["football", "basketball"] as const satisfies readonly Sport[];
export type LibrarySport = (typeof LIBRARY_SPORTS)[number];

/** The shelves, in their order. */
export const SHELVES = ["biography", "club", "season"] as const satisfies readonly LibraryShelf[];

export const SHELF_TITLE: Readonly<Record<LibraryShelf, string>> = {
  biography: "ביוגרפיות",
  club: "על המועדון",
  season: "סקירות עונה",
};

/** One item's shelf, after "ספר ·". */
export const SHELF_OF_ITEM: Readonly<Record<LibraryShelf, string>> = {
  biography: "ביוגרפיה",
  club: "על המועדון",
  season: "סקירת עונה",
};

export const KIND_LABEL = { book: "ספר", film: "סרט" } as const;
export const ABOUT_TITLE = { book: "על הספר", film: "על הסרט" } as const;

export const moreTitle = (shelf: LibraryShelf): string => `עוד ${SHELF_TITLE[shelf]}`;

/** The word beside a book's pages or a film's minutes. */
export function lengthWord(kind: "book" | "film", length: number): string {
  if (kind === "book") return length === 1 ? "עמוד" : "עמודים";
  return length === 1 ? "דקה" : "דקות";
}

export const FACT_LABEL = {
  about: "על",
  directors: "בימוי",
  year: "יצא לאור",
  publisher: "הוצאה",
} as const;

export const byText = (writers: string): string => `מאת ${writers}`;
export const seasonName = (label: string): string => `עונת ${label}`;
export const atMaccabiText = (name: string): string => `${name} במכבי`;
export const SEASON_PAGE_LABEL = "לעמוד העונה";

/** "31 ספרים וסרטים על ...": how many there are and the years they came out in. */
export function bannerText(count: number, first: number | null, last: number | null): string {
  let since = "";
  if (first !== null && last !== null) {
    since = `, מ־${first}${last === first ? "" : ` עד ${last}`}`;
  }
  const what = count === 1 ? "ספר אחד" : `${formatNumber(count)} ספרים וסרטים`;
  return `${what} על המועדון, על השחקנים ועל העונות הגדולות${since}.`;
}
