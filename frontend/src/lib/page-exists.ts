// Which addresses are pages (T18), for the gate: an address the data has no page for is a 404
// the gate answers itself, with the whole site around it, before any page runs.
import type { PageList, Sport } from "./api/types";
import { parseRandomKind } from "./home/random";
import {
  parseGameId,
  parseOpponentId,
  parsePlayerId,
  parseSeasonSlug,
  parseSongId,
  parseSport,
} from "./params";

/** The pages of one data version, as sets to look in. */
export type PageSet = {
  version: string;
  sports: ReadonlyMap<
    Sport,
    { seasons: ReadonlySet<string>; games: ReadonlySet<number>; opponents: ReadonlySet<number> }
  >;
  players: ReadonlySet<number>;
  songs: ReadonlySet<number>;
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
        },
      ]),
    ),
    players: new Set(list.players),
    songs: new Set(list.songs),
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
  if (
    segments.length === 3 &&
    (second === "games" || second === "seasons" || second === "opponents")
  ) {
    const sport = parseSport(first ?? "");
    if (sport === null) return false;
    const found = pages?.sports.get(sport);
    if (pages !== null && found === undefined) return false;
    if (second === "games") {
      const id = parseGameId(third ?? "");
      return id !== null && (found === undefined || found.games.has(id));
    }
    if (second === "opponents") {
      const id = parseOpponentId(third ?? "");
      return id !== null && (found === undefined || found.opponents.has(id));
    }
    const slug = parseSeasonSlug(third ?? "");
    return slug !== null && (found === undefined || found.seasons.has(slug));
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
  if (segments.length === 2 && first === "songs") {
    const id = parseSongId(second ?? "");
    return id !== null && (pages === null || pages.songs.has(id));
  }
  return true;
}
