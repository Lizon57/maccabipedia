// A count of results that opens its games (T71): the game search, asked for the same thing and the
// result. Its numbers are the pages' own, official games only. Pure.
import type { GamesAddress } from "./games-search/address";
import { links } from "./routes";

const RESULT = { wins: "win", draws: "draw", losses: "loss" } as const;

type Results = Record<keyof typeof RESULT, number>;
export type ResultLinks = Record<keyof typeof RESULT, string | null>;

/** Per result, where its games are, past the search's banner; null for a count of 0, and for all
 * when the search cannot ask for the thing (`address` null). */
export function resultLinks(record: Results, address: GamesAddress | null): ResultLinks {
  const link = (key: keyof typeof RESULT) => {
    if (address === null || record[key] === 0) return null;
    const href = links.gamesSearch({ ...address, result: RESULT[key] });
    return href === null ? null : `${href}#results`;
  };
  return { wins: link("wins"), draws: link("draws"), losses: link("losses") };
}
