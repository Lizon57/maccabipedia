"use client";

import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { useAddressFilters } from "@/components/ui/hooks/use-address-filters";
import { type GamesFilters, gamesSearchPath } from "@/lib/games-search/address";
import { changedGames } from "@/lib/games-search/filters";
import type { Names } from "@/lib/games-search/words";

type Shown = { filters: GamesFilters; names: Names };

type Search = Shown & {
  /** A change of the filters, shown at once; `names`: those of what was just chosen. */
  choose: (change: Partial<GamesFilters>, names?: Names) => void;
};

const SearchContext = createContext<Search | null>(null);

export function useSearch(): Search {
  const found = useContext(SearchContext);
  if (found === null) throw new Error("no SearchProvider above");
  return found;
}

/** Holds what is chosen for the box and the order's list. The address is the truth; between a press
 * and its answer the pressed filters show. */
export function SearchProvider({
  filters,
  names,
  children,
}: {
  filters: GamesFilters;
  names: Names;
  children: ReactNode;
}) {
  const [pressed, setPressed] = useState<Shown | null>(null);
  const address = useAddressFilters<GamesFilters>({
    filters,
    hrefOf: gamesSearchPath,
    changed: changedGames,
    // Back, or a link on the page: the address again.
    onArrive: () => setPressed(null),
    resultsId: "results",
  });
  // Its answer has landed: kept, it would show for a frame on the next Back.
  useEffect(() => {
    setPressed((last) =>
      last !== null && gamesSearchPath(last.filters) === gamesSearchPath(filters) ? null : last,
    );
  }, [filters]);
  const shown =
    pressed !== null && gamesSearchPath(pressed.filters) !== gamesSearchPath(filters)
      ? pressed
      : { filters, names };
  const choose: Search["choose"] = (change, chosen) => {
    const named = { ...shown.names, ...chosen };
    address.choose(change);
    setPressed({ filters: address.requested.current, names: named });
  };
  return <SearchContext value={{ ...shown, choose }}>{children}</SearchContext>;
}
