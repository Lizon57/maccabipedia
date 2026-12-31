"use client";

import { focusSectionBar, type GameColumn, GamesList } from "@/components/ui/games-list/games-list";
import { choiceText } from "@/lib/games-list/choice";
import { REMOVE_FILTER } from "@/lib/labels";
import styles from "./record-games.module.css";
import { useRecord } from "./record-scope";

/** The page's list of games. The balance table's choice filters it, and then the title's bar has
 * the yellow button that clears the choice. */
export function RecordGames({ columns }: { columns: readonly GameColumn[] }) {
  const { view, rows, games, clearRows, ids, seasonsHref } = useRecord();
  const text = choiceText(rows, [...view.competitions, ...view.places]);

  function clear() {
    clearRows();
    // The button goes away with the choice: focus moves to the bar, which is then one button that folds.
    requestAnimationFrame(() => focusSectionBar(ids.games));
  }

  const action =
    rows.length > 0 ? (
      <button type="button" className={styles.clear} onClick={clear}>
        <span className={styles.chip}>
          <span className={styles["chip-text"]}>{text}</span>
          <span aria-hidden="true">×</span>
        </span>
        <span className="sr-only">, {REMOVE_FILTER}</span>
      </button>
    ) : undefined;

  return (
    <GamesList
      id={ids.games}
      games={games}
      columns={columns}
      action={action}
      resetKey={`${view.key}|${rows.join(",")}`}
      seasonsHref={seasonsHref}
    />
  );
}
