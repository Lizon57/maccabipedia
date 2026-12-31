"use client";

import { useEffect, useState } from "react";
import { SearchField } from "@/components/ui/search-field";
import { getGameChoices } from "@/lib/api/browser";
import type { NamedChoice } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import {
  LONG_FAILED,
  LONG_LOADING,
  LONG_RETRY,
  NONE_FOUND_IN_LIST,
} from "@/lib/games-search/words";
import { searchKey } from "@/lib/search-key";
import styles from "./search-box.module.css";

export type PillModel = {
  value: string;
  label: string;
  /** Null: no count (the branches). 0: cannot be pressed, unless it is the chosen one. */
  games: number | null;
  on: boolean;
};

/** A row of choices; the chosen one, pressed again, lets go. */
export function Pills({
  pills,
  onPick,
}: {
  pills: readonly PillModel[];
  onPick: (pill: PillModel) => void;
}) {
  return (
    <ul className={styles.pills}>
      {pills.map((pill) => (
        <li key={pill.value}>
          <button
            type="button"
            className={cx(styles.pill, pill.on && styles.on)}
            aria-pressed={pill.on}
            disabled={pill.games === 0 && !pill.on}
            onClick={() => onPick(pill)}
          >
            <bdi>{pill.label}</bdi>
            {pill.games !== null && <small>{formatNumber(pill.games)}</small>}
          </button>
        </li>
      ))}
    </ul>
  );
}

type Answer = { address: string; choices: NamedChoice[] | null };

/** A long filter's whole list, asked for when its box opens. `find`: the label of the search box over
 * it; none for a list short enough to read. */
export function LongChoices({
  address,
  chosen,
  find,
  onPick,
}: {
  address: string;
  chosen: string;
  find: string | null;
  onPick: (pill: PillModel) => void;
}) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [tries, setTries] = useState(0);
  const [text, setText] = useState("");

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new try asks again
  useEffect(() => {
    let live = true;
    getGameChoices(address).then(
      ({ choices }) => live && setAnswer({ address, choices }),
      () => live && setAnswer({ address, choices: null }),
    );
    return () => {
      live = false;
    };
  }, [address, tries]);

  const arrived = answer?.address === address ? answer : null;
  if (arrived === null) {
    return (
      <p className={styles.state} role="status">
        {LONG_LOADING}
      </p>
    );
  }
  if (arrived.choices === null) {
    return (
      <p className={styles.state} role="alert">
        {LONG_FAILED}
        <button
          type="button"
          className={styles.text}
          onClick={() => {
            setAnswer(null);
            setTries(tries + 1);
          }}
        >
          {LONG_RETRY}
        </button>
      </p>
    );
  }
  const key = searchKey(text);
  // a long list names only what has games: rows of zeros bury the rest
  const found = arrived.choices.filter(
    (choice) =>
      (choice.games > 0 || choice.value === chosen) && (key === "" || choice.search.includes(key)),
  );
  return (
    <>
      {find !== null && (
        <SearchField
          tone="thin"
          label={find}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onClear={() => setText("")}
          className={styles.find}
        />
      )}
      {found.length === 0 ? (
        <p className={styles.state} role="status">
          {NONE_FOUND_IN_LIST}
        </p>
      ) : (
        <div className={styles.scroll}>
          <Pills
            pills={found.map((choice) => ({
              value: choice.value,
              label: choice.name,
              games: choice.games,
              on: choice.value === chosen,
            }))}
            onPick={onPick}
          />
        </div>
      )}
    </>
  );
}
