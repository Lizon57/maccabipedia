"use client";

import { jumpTo } from "@/components/ui/links/jump";
import { SectionCard } from "@/components/ui/section-card";
import { DataTable, Td, Th, Tr } from "@/components/ui/table/data-table";
import { cx } from "@/lib/cx";
import { choiceText } from "@/lib/games-list/choice";
import { BALANCE_COLUMNS, BALANCE_TITLE, PICK_HINT, toGamesText } from "@/lib/labels";
import type { BalanceCells, BalanceRow } from "@/lib/opponent/model";
import { BALANCE_HEADING, GAMES_HEADING } from "@/lib/opponent/section-ids";
import { useOpponent } from "./opponent-scope";
import styles from "./record-table.module.css";

function Cells({ cells, hasDraw }: { cells: BalanceCells; hasDraw: boolean }) {
  return (
    <>
      <Td numeric>{cells.games}</Td>
      <Td numeric>{cells.wins}</Td>
      {hasDraw && <Td numeric>{cells.draws}</Td>}
      <Td numeric>{cells.losses}</Td>
      <Td numeric className={styles.goals}>
        <bdi dir="ltr">{cells.scored}</bdi>
      </Td>
      <Td numeric>{cells.percent}</Td>
    </>
  );
}

function PickRow({
  row,
  place,
  chosen,
  hasDraw,
  onPress,
}: {
  row: BalanceRow;
  place: boolean;
  chosen: boolean;
  hasDraw: boolean;
  onPress: (key: string) => void;
}) {
  return (
    <Tr tint={place} className={cx(styles.pick, chosen ? styles.chosen : "")}>
      <Th scope="row">
        <button
          type="button"
          className={styles.button}
          aria-pressed={chosen}
          onClick={() => onPress(row.key)}
        >
          <bdi>{row.label}</bdi>
        </button>
      </Th>
      <Cells cells={row.cells} hasDraw={hasDraw} />
    </Tr>
  );
}

/** "מאזן": a row per competition, then home, away and neutral, then the total. Every row is a
 * button that chooses it for the games table (`aria-pressed`, several at once); the total is
 * chosen when nothing else is, and pressing it clears the choice. The numbers never move with
 * the choice. */
export function RecordTable() {
  const { model, view, rows, games: listed, toggle, clearRows } = useOpponent();
  const { hasDraw } = model;
  const none = rows.length === 0;
  const text = choiceText(rows, [...view.competitions, ...view.places]);

  const [games, wins, draws, losses, percent] = [
    BALANCE_COLUMNS.games,
    BALANCE_COLUMNS.wins,
    BALANCE_COLUMNS.draws,
    BALANCE_COLUMNS.losses,
    BALANCE_COLUMNS.percent,
  ];
  return (
    <SectionCard
      id={BALANCE_HEADING}
      title={BALANCE_TITLE}
      // The games to remember stand beside it from 48rem, when there are any.
      fold={view.memory !== null && view.memory.length > 0 ? "phone" : true}
    >
      {/* Above the rows, where it is read before them; always there, so choosing does not move the table. */}
      <p className={styles.tip}>{PICK_HINT}</p>
      <DataTable caption={BALANCE_TITLE}>
        <thead>
          <tr>
            <Th scope="col">{BALANCE_COLUMNS.competition}</Th>
            <Th scope="col" numeric title={games[1]}>
              {games[0]}
            </Th>
            <Th scope="col" numeric title={wins[1]}>
              {wins[0]}
            </Th>
            {hasDraw && (
              <Th scope="col" numeric title={draws[1]}>
                {draws[0]}
              </Th>
            )}
            <Th scope="col" numeric title={losses[1]}>
              {losses[0]}
            </Th>
            <Th scope="col" numeric className={styles.goals}>
              {model.scoredLabel}
            </Th>
            <Th scope="col" numeric title={percent[1]}>
              {percent[0]}
            </Th>
          </tr>
        </thead>
        <tbody>
          {view.competitions.map((row) => (
            <PickRow
              key={row.key}
              row={row}
              place={false}
              chosen={rows.includes(row.key)}
              hasDraw={hasDraw}
              onPress={toggle}
            />
          ))}
          {view.places.map((row) => (
            <PickRow
              key={row.key}
              row={row}
              place
              chosen={rows.includes(row.key)}
              hasDraw={hasDraw}
              onPress={toggle}
            />
          ))}
        </tbody>
        <tfoot>
          <Tr className={cx(styles.pick, none ? styles.chosen : "")}>
            <Th scope="row">
              <button
                type="button"
                className={styles.button}
                aria-pressed={none}
                onClick={clearRows}
              >
                {view.total.label}
              </button>
            </Th>
            <Cells cells={view.total.cells} hasDraw={hasDraw} />
          </Tr>
        </tfoot>
      </DataTable>
      {!none && (
        <p className={styles.tip}>
          <span>
            נבחר: <b>{text}</b>
          </span>
          {listed.count !== 0 && (
            <a href={`#${GAMES_HEADING}`} onClick={jumpTo(GAMES_HEADING)}>
              {toGamesText(listed.count)}
            </a>
          )}
        </p>
      )}
      {view.noResult !== null && <p className={styles.note}>{view.noResult}</p>}
    </SectionCard>
  );
}
