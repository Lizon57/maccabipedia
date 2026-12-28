"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { DataTable, Td, Th, Tr, WIDE_TABLE } from "@/components/ui/data-table";
import { NameLink } from "@/components/ui/name-link";
import { SectionCard } from "@/components/ui/section-card";
import { SiteLink } from "@/components/ui/site-link";
import { keepVisit } from "@/components/ui/use-visit-state";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import {
  ALL_GAMES_TITLE,
  gamesText,
  gamesWord,
  NO_MATCHING_GAMES,
  OPPONENT_GAMES_COLUMNS,
  REMOVE_FILTER,
  SIDE_SCROLL_HINT,
  TO_THE_GAME,
} from "@/lib/labels";
import { choiceText } from "@/lib/opponent/choice";
import type { GameRowModel } from "@/lib/opponent/model";
import { GAMES_HEADING } from "@/lib/opponent/section-ids";
import styles from "./games-table.module.css";
import { useOpponent } from "./opponent-scope";

const FOCUS_ID = "opponent-games-focus";
const SCROLL_KEY = "opponent-games";
/** A table of more rows than this fills its tall box and is drawn only when near the screen (T77). */
const DEFERRED_FROM = 20;

function GameRow({ game, hasNames }: { game: GameRowModel; hasNames: boolean }) {
  return (
    <Tr>
      <Th scope="row" sticky>
        {game.date}
      </Th>
      <Td>
        <span className={styles["result-box"]}>
          {game.href === null ? (
            <span className={styles.score}>{game.score}</span>
          ) : (
            <SiteLink href={game.href} className={cx(styles.score, game.win ? styles.win : "")}>
              <bdi dir="ltr">{game.score}</bdi>
              <span className="sr-only">
                {" "}
                {TO_THE_GAME} {game.date}
              </span>
            </SiteLink>
          )}
          {game.decided !== null && <span className={styles.decided}>({game.decided})</span>}
          <span className={cx(styles.words, game.win ? styles["words-win"] : "")}>
            {game.words}
          </span>
        </span>
      </Td>
      <Td>{game.competitionName}</Td>
      <Td>{game.stage}</Td>
      <Td>
        <ValueOrUnknown value={game.placeLabel} />
      </Td>
      <Td>
        <ValueOrUnknown value={game.venue} />
      </Td>
      {hasNames && (
        <Td>
          <bdi>{game.name}</bdi>
        </Td>
      )}
      <Td numeric className={styles["season-cell"]}>
        <NameLink href={game.seasonHref} cover>
          {game.seasonHref === null ? (
            game.season
          ) : (
            <span className={styles.season}>{game.season}</span>
          )}
        </NameLink>
      </Td>
    </Tr>
  );
}

/** "כל המשחקים": one row per game, newest first, in a table of limited height that scrolls inside.
 * The balance table's choice filters it. The title shows the number shown and, with a choice, the
 * yellow button that clears it. */
export function GamesTable() {
  const { model, view, rows, shown, clearRows } = useOpponent();
  const chosen = rows.length > 0;
  const text = choiceText(rows, [...view.competitions, ...view.places]);
  const columns = OPPONENT_GAMES_COLUMNS;
  const { bfcacheId } = useRouter();

  // A choice with no games takes the table away, and with it the scroll region that resets itself:
  // the next choice would open at the old place. The place is put back to the top here.
  const empty = shown.length === 0;
  useEffect(() => {
    if (empty) keepVisit(bfcacheId, SCROLL_KEY, { top: 0, left: 0 });
  }, [empty, bfcacheId]);

  function clear() {
    clearRows();
    // The button goes away with the choice: focus moves to the title.
    requestAnimationFrame(() => document.getElementById(FOCUS_ID)?.focus());
  }

  const action = chosen ? (
    <button type="button" className={styles.clear} onClick={clear}>
      <span className={styles.chip}>
        <span className={styles["chip-text"]}>{text}</span>
        <span aria-hidden="true">×</span>
      </span>
      <span className="sr-only">, {REMOVE_FILTER}</span>
    </button>
  ) : undefined;
  return (
    <SectionCard
      id={GAMES_HEADING}
      title={
        <span>
          <span id={FOCUS_ID} tabIndex={-1} className={styles.focus}>
            {ALL_GAMES_TITLE}
          </span>{" "}
          <span className={styles.count}>
            {formatNumber(shown.length)}
            <span className="sr-only"> {gamesWord(shown.length)}</span>
          </span>
        </span>
      }
      action={action}
    >
      <p className="sr-only" role="status">
        {gamesText(shown.length)}
      </p>
      {shown.length === 0 ? (
        <p className={styles.empty}>{NO_MATCHING_GAMES}</p>
      ) : (
        <DataTable
          caption={ALL_GAMES_TITLE}
          hint={SIDE_SCROLL_HINT}
          minWidth={WIDE_TABLE}
          tall
          deferred={shown.length > DEFERRED_FROM}
          scrollKey={SCROLL_KEY}
          resetKey={`${view.key}|${rows.join(",")}`}
        >
          <thead>
            <tr>
              <Th scope="col" sticky>
                {columns.date}
              </Th>
              <Th scope="col">{columns.result}</Th>
              <Th scope="col">{columns.competition}</Th>
              <Th scope="col">{columns.stage}</Th>
              <Th scope="col">{columns.place}</Th>
              <Th scope="col">{columns.venue}</Th>
              {model.hasNames && <Th scope="col">{columns.name}</Th>}
              <Th scope="col">{columns.season}</Th>
            </tr>
          </thead>
          <tbody>
            {shown.map((game) => (
              <GameRow key={game.id} game={game} hasNames={model.hasNames} />
            ))}
          </tbody>
        </DataTable>
      )}
    </SectionCard>
  );
}
