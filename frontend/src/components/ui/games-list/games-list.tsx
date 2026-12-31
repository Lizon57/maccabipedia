"use client";

import { useRouter } from "next/navigation";
import { type CSSProperties, type ReactNode, useEffect } from "react";
import { keepVisit } from "@/components/ui/hooks/use-visit-state";
import { NameLink } from "@/components/ui/links/name-link";
import { SiteLink } from "@/components/ui/links/site-link";
import { FullListStatus } from "@/components/ui/lists/full-list";
import { ShowAll } from "@/components/ui/lists/show-all";
import { PIECE, useDrawnRows } from "@/components/ui/lists/use-drawn-rows";
import { useShowAll } from "@/components/ui/lists/use-show-all";
import { SectionCard } from "@/components/ui/section-card";
import { DataTable, Td, Th, Tr, WIDE_TABLE } from "@/components/ui/table/data-table";
import { scrollVisitKey } from "@/components/ui/table/scroll-region";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { FIRST_GAMES, type GameRowModel } from "@/lib/games-list/rows";
import {
  ALL_GAMES_IN_SEASONS,
  ALL_GAMES_TITLE,
  GAMES_COLUMNS,
  GAMES_FAILED,
  GAMES_LOADING,
  gamesText,
  gamesWord,
  NO_MATCHING_GAMES,
  SIDE_SCROLL_HINT,
  TO_THE_GAME,
} from "@/lib/labels";
import styles from "./games-list.module.css";
import type { Games } from "./use-games-list";

/** A table of more rows than this fills its tall box and is drawn only when near the screen (T77). */
const DEFERRED_FROM = 20;

/** The columns after the date and the result, which every list has. "opponent-link": the opponent
 * column whose names lead to their pages (a venue's list, T148). */
export type GameColumn =
  "competition" | "stage" | "place" | "venue" | "opponent" | "opponent-link" | "season";

/** Focus to a section's bar, which folds: for a control that goes away. `id`: its heading's, which
 * the fold's button stands beside when the bar has a control of its own. */
export function focusSectionBar(id: string): void {
  const bar = document.getElementById(id)?.closest("section");
  bar?.querySelector<HTMLElement>("[data-fold]")?.focus();
}

function Cell({ column, game }: { column: GameColumn; game: GameRowModel }) {
  switch (column) {
    case "competition":
      return <Td>{game.competitionName}</Td>;
    case "stage":
      return <Td>{game.stage}</Td>;
    case "place":
      return (
        <Td>
          <ValueOrUnknown value={game.placeLabel} />
        </Td>
      );
    case "venue":
      return (
        <Td className={styles["link-cell"]}>
          {game.venueHref === null ? (
            <ValueOrUnknown value={game.venue} />
          ) : (
            <NameLink href={game.venueHref} cover>
              {game.venue}
            </NameLink>
          )}
        </Td>
      );
    case "opponent":
      return (
        <Td>
          <bdi>{game.name}</bdi>
        </Td>
      );
    case "opponent-link":
      return (
        <Td className={styles["link-cell"]}>
          <NameLink href={game.opponentHref} cover>
            <bdi>{game.name}</bdi>
          </NameLink>
        </Td>
      );
    case "season":
      return (
        <Td numeric className={styles["link-cell"]}>
          <NameLink href={game.seasonHref} cover>
            {game.season}
          </NameLink>
        </Td>
      );
  }
}

function GameRow({
  game,
  columns,
  rowIndex,
}: {
  game: GameRowModel;
  columns: readonly GameColumn[];
  /** Its place in a table that holds only some of the rows. */
  rowIndex: number | undefined;
}) {
  return (
    <Tr aria-rowindex={rowIndex}>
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
          <span className={cx(styles.words, game.win ? styles["words-win"] : "")}>
            {game.words}
          </span>
        </span>
      </Td>
      {columns.map((column) => (
        <Cell key={column} column={column} game={game} />
      ))}
    </Tr>
  );
}

/** "כל המשחקים" (T19, T116): one row per game, newest first. Closed it shows the first games in a
 * plain table. "הצג הכל" is one way (owner): every game, in a box that scrolls inside and is as
 * high as the closed table and its button were, so nothing below moves; open for the visit. The
 * title has the number of games, and none while it is not known. A list of no more games than a
 * closed one shows has no button and is the tall table. A long open list draws its rows in pieces
 * (`useDrawnRows`). */
export function GamesList({
  id,
  games,
  columns,
  action,
  resetKey,
  seasonsHref,
}: {
  /** The section heading's id. */
  id: string;
  games: Games;
  columns: readonly GameColumn[];
  /** What stands at the end of the title's bar. */
  action?: ReactNode;
  /** The table goes back to the top when this changes: a new choice. */
  resetKey: string;
  /** Where the rest of the games are without scripts. */
  seasonsHref: string | null;
}) {
  const { list, matching, count, long } = games;
  const shown = list.open ? matching : matching.slice(0, FIRST_GAMES);
  const more = !list.open && count !== null && count > FIRST_GAMES;
  const { bfcacheId } = useRouter();
  const { block, height, showAll, status } = useShowAll(id, list, () => focusSectionBar(id));
  const { drawn, onNearEnd } = useDrawnRows(id, shown, resetKey);
  const pieces = list.open && shown.length > PIECE;

  // A choice with no games takes the table away, and with it the scroll region that resets itself:
  // the next choice would open at the old place. The place is put back to the top here.
  const empty = shown.length === 0;
  useEffect(() => {
    if (empty) keepVisit(bfcacheId, scrollVisitKey(list.boxKey), { top: 0, left: 0 });
  }, [empty, bfcacheId, list.boxKey]);

  return (
    <SectionCard
      id={id}
      title={
        <span>
          {ALL_GAMES_TITLE}
          {count !== null && (
            <>
              {" "}
              <span className={styles.count}>
                {formatNumber(count)}
                <span className="sr-only"> {gamesWord(count)}</span>
              </span>
            </>
          )}
        </span>
      }
      action={action}
    >
      <p className="sr-only" role="status">
        {count === null ? "" : gamesText(count)}
      </p>
      <div
        ref={block}
        className={styles.block}
        style={
          list.open && height !== null
            ? ({ "--tall-max": `${height}px` } as CSSProperties)
            : undefined
        }
      >
        {shown.length > 0 && (
          <DataTable
            caption={ALL_GAMES_TITLE}
            hint={SIDE_SCROLL_HINT}
            minWidth={WIDE_TABLE}
            tall={list.open || !long}
            deferred={list.open && shown.length > DEFERRED_FROM}
            scrollKey={list.boxKey}
            resetKey={resetKey}
            onNearEnd={onNearEnd}
            rowCount={pieces ? shown.length + 1 : undefined}
          >
            <thead>
              <tr aria-rowindex={pieces ? 1 : undefined}>
                <Th scope="col" sticky>
                  {GAMES_COLUMNS.date}
                </Th>
                <Th scope="col">{GAMES_COLUMNS.result}</Th>
                {columns.map((column) => (
                  <Th key={column} scope="col">
                    {GAMES_COLUMNS[column]}
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {drawn.map((game, index) => (
                <GameRow
                  key={game.id}
                  game={game}
                  columns={columns}
                  rowIndex={pieces ? index + 2 : undefined}
                />
              ))}
            </tbody>
          </DataTable>
        )}
        {count === 0 && <p className={styles.empty}>{NO_MATCHING_GAMES}</p>}
        {/* The button's height stays while there are words here; then the box takes its room. */}
        {long && (
          <div className={cx(styles.foot, (more || list.waiting) && styles.held)}>
            <FullListStatus list={status} loading={GAMES_LOADING} failed={GAMES_FAILED} />
            {more && <ShowAll open={false} onToggle={showAll} name={ALL_GAMES_TITLE} />}
          </div>
        )}
      </div>
      {long && (
        <p className={styles.unscripted}>
          {seasonsHref === null ? (
            ALL_GAMES_IN_SEASONS
          ) : (
            <SiteLink href={seasonsHref}>{ALL_GAMES_IN_SEASONS}</SiteLink>
          )}
        </p>
      )}
    </SectionCard>
  );
}
