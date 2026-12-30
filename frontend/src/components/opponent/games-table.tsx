"use client";

import { focusSectionBar, type GameColumn, GamesList } from "@/components/ui/games-list/games-list";
import { choiceText } from "@/lib/games-list/choice";
import { REMOVE_FILTER } from "@/lib/labels";
import { GAMES_HEADING } from "@/lib/opponent/section-ids";
import styles from "./games-table.module.css";
import { useOpponent } from "./opponent-scope";

const COLUMNS: GameColumn[] = ["competition", "stage", "place", "venue", "season"];
/** A club of several names also says under which each game was played. */
const COLUMNS_WITH_NAMES: GameColumn[] = [
  "competition",
  "stage",
  "place",
  "venue",
  "opponent",
  "season",
];

/** The club's list of games. The balance table's choice filters it, and then the title's bar has
 * the yellow button that clears the choice. */
export function GamesTable() {
  const { model, view, rows, games, clearRows } = useOpponent();
  const text = choiceText(rows, [...view.competitions, ...view.places]);

  function clear() {
    clearRows();
    // The button goes away with the choice: focus moves to the bar, which is then one button that folds.
    requestAnimationFrame(() => focusSectionBar(GAMES_HEADING));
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
      id={GAMES_HEADING}
      games={games}
      columns={model.hasNames ? COLUMNS_WITH_NAMES : COLUMNS}
      action={action}
      resetKey={`${view.key}|${rows.join(",")}`}
      seasonsHref={model.seasonsHref}
    />
  );
}
