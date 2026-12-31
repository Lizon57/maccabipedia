"use client";

import { DropList } from "@/components/ui/drop-list";
import { SortIcon } from "@/components/ui/icons";
import { type GamesFilters, gamesSearchPath } from "@/lib/games-search/address";
import { changedGames } from "@/lib/games-search/filters";
import { SORT_LABEL, SORT_OPTIONS } from "@/lib/games-search/words";
import { useSearch } from "./search-context";

/** The order of the cards. */
export function SortSelect() {
  const { filters, choose } = useSearch();
  const orders = SORT_OPTIONS.map(({ value, label }) => ({
    value,
    label,
    current: value === filters.sort,
    href: gamesSearchPath(changedGames(filters, { sort: value })),
  }));
  return (
    <DropList
      id="games-sort"
      label={SORT_LABEL}
      value={orders.find((order) => order.current)?.label ?? ""}
      icon={<SortIcon />}
      choices={orders}
      onPress={(order, event) => {
        event.preventDefault();
        choose({ sort: order.value as GamesFilters["sort"] });
      }}
    />
  );
}
