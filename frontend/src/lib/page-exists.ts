// Which addresses are pages (T18), for the gate: an address the data has no page for is a 404
// the gate answers itself, with the whole site around it, before any page runs.
import type { PageList, Sport } from "./api/types";
import { parseRandomKind } from "./home/random";
import {
  parseCompetitionId,
  parseGameId,
  parseLibraryId,
  parseOpponentId,
  parsePlayerId,
  parseSeasonSlug,
  parseSongId,
  parseSport,
  parseVenueId,
} from "./params";

/** The kinds of page under a branch: the address's segment, and what reads its last part. */
const SPORT_PAGES = {
  games: parseGameId,
  seasons: parseSeasonSlug,
  opponents: parseOpponentId,
  venues: parseVenueId,
  competitions: parseCompetitionId,
} as const satisfies Record<string, (value: string) => number | string | null>;

type SportKind = keyof typeof SPORT_PAGES;

const isSportKind = (segment: string): segment is SportKind => Object.hasOwn(SPORT_PAGES, segment);

/** The pages of one data version, as sets to look in. */
export type PageSet = {
  version: string;
  sports: ReadonlyMap<
    Sport,
    {
      seasons: ReadonlySet<string>;
      games: ReadonlySet<number>;
      opponents: ReadonlySet<number>;
      venues: ReadonlySet<number>;
      competitions: ReadonlySet<number>;
    }
  >;
  players: ReadonlySet<number>;
  coaches: ReadonlySet<number>;
  songs: ReadonlySet<number>;
  library: ReadonlySet<number>;
};

export function pageSetOf(list: PageList, version: string): PageSet {
  return {
    version,
    sports: new Map(
      list.sports.map((entry) => [
        entry.sport,
        {
          seasons: new Set(entry.seasons),
          games: new Set(entry.games),
          opponents: new Set(entry.opponents),
          venues: new Set(entry.venues),
          competitions: new Set(entry.competitions),
        },
      ]),
    ),
    players: new Set(list.players),
    coaches: new Set(list.coaches),
    songs: new Set(list.songs),
    library: new Set(list.library),
  };
}

function decoded(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/** False for an address of a page kind with no such page: a malformed ID, slug or sport, or one
 * the data lacks. True for everything else, an address of no known kind too: Next decides it
 * (the home page, or its own 404 for an address with no route). With no list (`null`) only a
 * malformed address is false: what the data holds is not known. */
export function pageExists(pathname: string, pages: PageSet | null): boolean {
  const parts = pathname.split("/").slice(1);
  if (parts.at(-1) === "") parts.pop();
  const segments = parts.map(decoded);
  const [first, second, third] = segments;
  if (segments.length === 3 && isSportKind(second ?? "")) {
    const kind = second as SportKind;
    const sport = parseSport(first ?? "");
    if (sport === null) return false;
    const found = pages?.sports.get(sport);
    if (pages !== null && found === undefined) return false;
    const id = SPORT_PAGES[kind](third ?? "");
    const known: ReadonlySet<number | string> | undefined = found?.[kind];
    return id !== null && (known === undefined || known.has(id));
  }
  // A ball of the progress board: the route picks the page.
  if (segments.length === 3 && first === "random") {
    return parseRandomKind(second ?? "") !== null && parseSport(third ?? "") !== null;
  }
  if (segments.length === 2 && second === "titles") {
    return parseSport(first ?? "") !== null;
  }
  if (segments.length === 2 && first === "players") {
    const id = parsePlayerId(second ?? "");
    return id !== null && (pages === null || pages.players.has(id));
  }
  // A coach's number is his player number, when he has both.
  if (segments.length === 2 && first === "coaches") {
    const id = parsePlayerId(second ?? "");
    return id !== null && (pages === null || pages.coaches.has(id));
  }
  if (segments.length === 2 && first === "library") {
    const id = parseLibraryId(second ?? "");
    return id !== null && (pages === null || pages.library.has(id));
  }
  if (segments.length === 2 && first === "songs") {
    const id = parseSongId(second ?? "");
    return id !== null && (pages === null || pages.songs.has(id));
  }
  return true;
}
