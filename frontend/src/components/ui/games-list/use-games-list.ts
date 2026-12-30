"use client";

import { useMemo } from "react";
import { type FullList, useFullList } from "@/components/ui/lists/full-list";
import { getGameList } from "@/lib/api/browser";
import type { ListedGame, Sport } from "@/lib/api/types";
import { matches, type RowKey } from "@/lib/games-list/choice";
import { FIRST_GAMES, type GameRowModel, gameRow } from "@/lib/games-list/rows";

const readGames = async (address: string) => (await getGameList(address)).games;

export type Games = {
  list: FullList<ListedGame[]>;
  /** The games the choice leaves, newest first; while the whole list is not here, those of the
   * first games of the chosen name. */
  matching: readonly GameRowModel[];
  /** How many games the choice leaves; null while rows are chosen and the games are not here. */
  count: number | null;
  /** The page has more games than a closed list shows. */
  long: boolean;
};

/** The games of a page's list (T116): the first games came with the page, the rest are asked for
 * once, when the list is opened or a row of a balance table is chosen. */
export function useGamesList({
  id,
  first,
  total,
  address,
  sport,
  name,
  rows,
}: {
  /** Unique on the page: what is kept for the visit goes under it. */
  id: string;
  /** The newest games of each name, newest first. */
  first: readonly GameRowModel[];
  /** The games of the chosen name. */
  total: number;
  /** Where every game is asked for; null: `first` has them all. */
  address: string | null;
  sport: Sport;
  /** The chosen name, compared with each game's opponent at the time (`GameRowModel.name`); null:
   * every name, which a page of another kind (a ground's) always passes. */
  name: string | null;
  /** The chosen rows. */
  rows: readonly RowKey[];
}): Games {
  // A name of few games has all of them in `first`: nothing to ask for.
  const few = total <= FIRST_GAMES;
  const wanted = !few && rows.length > 0 ? `${name}|${rows.join(",")}` : null;
  const list = useFullList(id, address, readGames, wanted);
  const full = useMemo(
    () => list.full?.map((game) => gameRow(game, sport)) ?? null,
    [list.full, sport],
  );
  const complete = full !== null || few || address === null;
  const matching = useMemo(() => {
    if (full !== null) return full.filter((game) => matches(game, name, rows));
    const newest = first.filter((game) => matches(game, name, []));
    // Without all the games: the name's first games, then the rows; else an old game of another
    // name's first games would stand under a gap.
    const known = complete ? newest : newest.slice(0, FIRST_GAMES);
    return known.filter((game) => matches(game, name, rows));
  }, [full, first, complete, name, rows]);
  const count = complete ? matching.length : rows.length === 0 ? total : null;
  return {
    list: { ...list, waiting: list.waiting && !complete },
    matching,
    count,
    long: address !== null || first.length > FIRST_GAMES,
  };
}
