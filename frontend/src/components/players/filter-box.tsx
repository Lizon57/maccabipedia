"use client";

import { useState } from "react";
import { useAddressFilters } from "@/components/ui/hooks/use-address-filters";
import { pill } from "@/components/ui/pill";
import { cx } from "@/lib/cx";
import {
  PLAYERS_DECADE_LABEL,
  PLAYERS_FIND_LABEL,
  PLAYERS_POSITION_LABEL,
  PLAYERS_SEARCH_BUTTON,
  PLAYERS_SEARCH_LABEL,
  PLAYERS_SORT_LABEL,
  UNKNOWN,
} from "@/lib/labels";
import {
  type PlayersFilters,
  type PlayersSort,
  type PositionChoice,
  SHOWN_STEP,
} from "@/lib/players/address";
import { type Option, positionOptions, sortOptions } from "@/lib/players/select";
import { paths } from "@/lib/routes";
import styles from "./filter-box.module.css";

type Props = { filters: PlayersFilters; decades: readonly Option[] };

/** What a list shows for an address's unknown value: its own entry, so choosing any other,
 * "all" too, is a change. */
const BAD = "?";

const shownIn = (filters: PlayersFilters) => {
  const of = (name: "position" | "decade" | "sort", value: string) =>
    filters.bad?.includes(name) ? BAD : value;
  return {
    position: of("position", filters.position ?? ""),
    decade: of("decade", String(filters.decade ?? "")),
    sort: of("sort", filters.sort),
  };
};

/** The name search and the three lists of "כל השחקנים". It only changes the address. A GET form
 * to `/players#results`: without scripts the "חיפוש" button sends it. */
export function FilterBox({ filters, decades }: Props) {
  const [position, setPosition] = useState<string>(shownIn(filters).position);
  const [decade, setDecade] = useState(shownIn(filters).decade);
  const [sort, setSort] = useState<string>(shownIn(filters).sort);
  const { text, type, search, choose } = useAddressFilters<PlayersFilters>({
    filters,
    // An unknown value has the clean address's parts: the mark tells them apart, and is never sent.
    hrefOf: (of) => (of.invalid ? `${paths.players(of)}#invalid` : paths.players(of)),
    changed: (last, change) => ({ ...last, ...change, show: SHOWN_STEP, invalid: false }),
    onArrive: (arrived) => {
      const shown = shownIn(arrived);
      setPosition(shown.position);
      setDecade(shown.decade);
      setSort(shown.sort);
    },
    resultsId: "results",
  });

  const list = (
    label: string,
    name: "position" | "decade" | "sort",
    value: string,
    options: readonly Option[],
    change: (value: string) => void,
  ) => {
    // Once the address is clean, a list left on the unknown value is back at its first.
    const stale = value === BAD && !filters.invalid;
    return (
      <label className={styles.select}>
        {label}
        <select
          name={name}
          value={stale ? options[0]?.value : value}
          onChange={(event) => change(event.target.value)}
        >
          {value === BAD && !stale && (
            <option value={BAD} disabled>
              {UNKNOWN}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  };

  return (
    <search aria-label={PLAYERS_FIND_LABEL}>
      <form method="get" action="/players#results" onSubmit={search} className={styles.form}>
        {filters.sport !== "football" && <input type="hidden" name="sport" value={filters.sport} />}
        <input type="hidden" name="tab" value="all" />
        <input
          type="search"
          name="q"
          aria-label={PLAYERS_SEARCH_LABEL}
          placeholder={PLAYERS_SEARCH_LABEL}
          autoComplete="off"
          value={text}
          onChange={type}
          className={styles.input}
        />
        {list(
          PLAYERS_POSITION_LABEL,
          "position",
          position,
          positionOptions(filters.sport),
          (next) => {
            setPosition(next);
            choose({ position: (next || null) as PositionChoice | null });
          },
        )}
        {list(PLAYERS_DECADE_LABEL, "decade", decade, decades, (next) => {
          setDecade(next);
          choose({ decade: next === "" ? null : Number(next) });
        })}
        {list(PLAYERS_SORT_LABEL, "sort", sort, sortOptions(filters.sport), (next) => {
          setSort(next);
          choose({ sort: next as PlayersSort });
        })}
        <button type="submit" className={cx(pill("accent"), styles.submit)}>
          {PLAYERS_SEARCH_BUTTON}
        </button>
      </form>
    </search>
  );
}
