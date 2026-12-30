"use client";

import type { GamesFilters } from "@/lib/games-search/address";
import { SORT_LABEL, SORT_OPTIONS } from "@/lib/games-search/words";
import styles from "./games-search-view.module.css";
import { useSearch } from "./search-context";

/** The order of the cards. */
export function SortSelect() {
  const { filters, choose } = useSearch();
  return (
    <label className={styles.sort}>
      {SORT_LABEL}
      <select
        value={filters.sort}
        onChange={(event) => choose({ sort: event.target.value as GamesFilters["sort"] })}
      >
        {SORT_OPTIONS.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
