import { type LegendGroup, LegendSwatch } from "@/components/ui/legend";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { DataTable, Td, Th, Tr } from "@/components/ui/table/data-table";
import { cx } from "@/lib/cx";
import type { BasketballModel, BasketballSide, StatColumn } from "@/lib/game/basketball";
import { SIDE_SCROLL_HINT, UNKNOWN } from "@/lib/labels";
import type { NoteNumbers } from "@/lib/notes/notes";
import { sideRowPlace } from "@/lib/notes/places";
import styles from "./basketball-stats.module.css";
import { PlayerName, ShirtNumber } from "./player-name";
import { PeopleLine, TeamTables } from "./team-tables";

const TITLE_ID = "stats-title";

const BENCH: LegendGroup[] = [
  {
    key: "bench",
    entries: [{ key: "bench", sign: <LegendSwatch kind="bench" />, label: "עלה מהספסל" }],
  },
];

/** The points stay in view beside the name while a phone scrolls the table. */
function stuck(column: StatColumn | undefined) {
  return column?.strong ? { sticky: true, className: styles["points-column"] } : {};
}

function SideTable({ side, at }: { side: BasketballSide; at: NoteNumbers }) {
  const nameClass = side.showNumbers ? styles["name-second"] : styles["name-first"];
  return (
    <DataTable caption={`סטטיסטיקה ${side.teamName}`} hint={SIDE_SCROLL_HINT} minWidth="820px">
      <thead>
        <tr>
          {side.showNumbers ? (
            <Th scope="col" sticky className={styles.number}>
              מס׳
            </Th>
          ) : null}
          <Th scope="col" sticky className={nameClass}>
            שחקן
          </Th>
          {side.columns.map((c) => (
            <Th key={c.key} scope="col" numeric {...stuck(c)}>
              <abbr title={c.title} className={styles.abbr}>
                {c.label}
              </abbr>
            </Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {side.rows.map((row) => (
          <Tr key={row.line} tint={row.substitute}>
            {side.showNumbers ? (
              <Td sticky className={cx(styles.number, styles["number-cell"])}>
                <ShirtNumber number={row.number} />
              </Td>
            ) : null}
            <Th scope="row" sticky className={nameClass}>
              {/* The name twice: the hidden one (CSS) keeps the column as wide as the longest name. */}
              <span className={styles["name-box"]} data-name={row.placeholder ? UNKNOWN : row.name}>
                <span className={styles["name-text"]}>
                  <PlayerName person={row} />
                  <NoteRef number={at[sideRowPlace(side.side, row.line)]} />
                </span>
              </span>
            </Th>
            {row.cells.map((cell, i) => (
              <Td key={side.columns[i]?.key} numeric {...stuck(side.columns[i])}>
                <span dir="ltr">{cell.text}</span>
              </Td>
            ))}
          </Tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          {side.showNumbers ? <Td sticky className={styles.number} /> : null}
          <Th scope="row" sticky className={nameClass}>
            סה״כ
          </Th>
          {side.totals.map((cell, i) => (
            <Td key={side.columns[i]?.key} numeric {...stuck(side.columns[i])}>
              <span dir="ltr">{cell.text}</span>
              {cell.percentText ? (
                <span className={styles.percent} dir="ltr">
                  {cell.percentText}
                </span>
              ) : null}
            </Td>
          ))}
        </tr>
      </tfoot>
    </DataTable>
  );
}

/** "סטטיסטיקה" of a basketball game: a stats table per team, each under its name. Phones pick
 * the team with the pills; from 48rem both show, one under the other (13 columns need the width).
 * The title opens the legend: the bench tint. The short column names are `abbr`s with their full words. */
export function BasketballStats({ model, at = {} }: { model: BasketballModel; at?: NoteNumbers }) {
  return (
    <TeamTables
      id={TITLE_ID}
      title="סטטיסטיקה"
      legend={model.hasBench ? BENCH : undefined}
      wide="stacked"
      sides={model.sides}
      at={at}
      teamClass={(side) => cx(styles.team, side.showNumbers && styles.numbered)}
      table={(side) => <SideTable side={side} at={at} />}
      under={(side) => <PeopleLine label="לא שיחקו" people={side.notPlayed} />}
    />
  );
}
