import type { LibraryPage, LibraryRow } from "../api/types";
import type { CoverOf } from "./words";

export const row = (over: Partial<LibraryRow>): LibraryRow => ({
  id: 1,
  wiki_page_id: 101,
  sport: "football",
  kind: "book",
  shelf: "biography",
  name: "ספר",
  writers: "כותב",
  year: 1990,
  ...over,
});

export const page = (over: Partial<LibraryPage>): LibraryPage => ({
  ...row({}),
  directors: null,
  publisher: "הוצאה",
  length: 190,
  description: [],
  person: null,
  season: null,
  more: [],
  ...over,
});

const picture = { src: "cover.jpg", width: 400, height: 600 };
export const coverOf: CoverOf = (pageId) =>
  pageId === 101 ? { small: picture, large: picture, position: "50% 20%" } : null;
