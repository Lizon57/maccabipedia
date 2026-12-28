import type { CSSProperties } from "react";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { DataTable, Td, Th } from "@/components/ui/table/data-table";
import { cx } from "@/lib/cx";
import type { VolleyballModel, VolleyballSide } from "@/lib/game/volleyball";
import type { NoteNumbers } from "@/lib/notes/notes";
import { sideRowPlace } from "@/lib/notes/places";
import { PlayerName, ShirtNumber } from "./player-name";
import { PeopleLine, TeamTables } from "./team-tables";
import styles from "./volleyball-points.module.css";

const TITLE_ID = "players-title";

function Points({
  points,
  share,
  muted,
  team,
}: {
  points: number | null;
  share: number;
  muted: boolean;
  team: "maccabi" | "opponent";
}) {
  if (points === null) return null;
  const style = { "--share": `${share}%` } as CSSProperties;
  return (
    <span className={styles["points-cell"]}>
      <span className={cx(styles.value, muted && styles.zero)}>{points}</span>
      <span className={styles.room} aria-hidden="true">
        {share > 0 ? <span className={cx(styles.bar, styles[team])} style={style} /> : null}
      </span>
    </span>
  );
}

function SideTable({ side, at }: { side: VolleyballSide; at: NoteNumbers }) {
  const footer = side.footer;
  const lead = side.showNumbers ? <Td /> : null;
  return (
    <DataTable caption={`שחקני ${side.teamName}`}>
      <thead>
        <tr>
          {side.showNumbers ? (
            <Th scope="col" className={styles["col-number"]}>
              מס׳
            </Th>
          ) : null}
          <Th scope="col" className={styles["col-name"]}>
            שחקן
          </Th>
          {side.hasPoints ? (
            <Th scope="col" className={styles["col-points"]}>
              נקודות
            </Th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {side.rows.map((row) => (
          <tr key={row.line}>
            {side.showNumbers ? (
              <Td className={styles.number}>
                <ShirtNumber number={row.number} />
              </Td>
            ) : null}
            <Th scope="row" className={styles["name-cell"]}>
              <PlayerName person={row} />
              <NoteRef number={at[sideRowPlace(side.side, row.line)]} />
            </Th>
            {side.hasPoints ? (
              <Td>
                <Points points={row.points} share={row.share} muted={row.muted} team={side.side} />
              </Td>
            ) : null}
          </tr>
        ))}
      </tbody>
      {footer ? (
        <tfoot>
          <tr>
            {lead}
            <Th scope="row">נקודות שחקנים</Th>
            <Td>
              <span className={styles.sum}>{footer.playerPoints}</span>
            </Td>
          </tr>
          {footer.opponentErrors !== null ? (
            <tr className={styles.errors}>
              {lead}
              <Th scope="row">מטעויות היריבה</Th>
              <Td>
                <span className={styles.sum}>{footer.opponentErrors}</span>
              </Td>
            </tr>
          ) : null}
          {footer.totalPoints !== null ? (
            <tr>
              {lead}
              <Th scope="row">סה״כ נקודות</Th>
              <Td>
                <span className={styles.sum}>{footer.totalPoints}</span>
              </Td>
            </tr>
          ) : null}
        </tfoot>
      ) : null}
    </DataTable>
  );
}

/** "שחקנים" of a volleyball game: a table per team with each player's points and a bar scaled to
 * the top scorer. Phones pick the team with the pills; from 48rem both show side by side. */
export function VolleyballPoints({ model, at = {} }: { model: VolleyballModel; at?: NoteNumbers }) {
  return (
    <TeamTables
      id={TITLE_ID}
      title="שחקנים"
      wide="columns"
      sides={model.sides}
      at={at}
      teamClass={() => styles.team}
      table={(side) => <SideTable side={side} at={at} />}
      under={(side) => <PeopleLine label="לא שיחקו" people={side.notPlayed} />}
    />
  );
}
