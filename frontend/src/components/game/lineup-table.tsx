import { DataTable, Td, Th, Tr } from "@/components/ui/data-table";
import { EventIcon } from "@/components/ui/event-icons";
import { NameLink } from "@/components/ui/name-link";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import type { LineupRow, LineupSide } from "@/lib/game/lineups";
import type { NoteNumbers } from "@/lib/notes/notes";
import { sideRowPlace } from "@/lib/notes/places";
import styles from "./lineup-table.module.css";

function Badges({ row }: { row: LineupRow }) {
  return (
    <>
      {row.goalkeeper ? <EventIcon kind="glove" label="שוער" /> : null}
      {row.captain ? <EventIcon kind="captain" label="קפטן" /> : null}
    </>
  );
}

function Name({ row }: { row: LineupRow }) {
  return row.placeholder ? (
    <ValueOrUnknown value={null} />
  ) : (
    <NameLink href={row.href} cover>
      {row.name}
    </NameLink>
  );
}

/** One team's table: number (when the team has numbers), name, events. Glove and armband follow
 * the number, or the name when there is no number column. */
export function LineupTable({ side, at = {} }: { side: LineupSide; at?: NoteNumbers }) {
  return (
    <DataTable caption={`הרכב ${side.teamName}`}>
      <thead>
        <tr>
          {side.showNumbers ? (
            <th scope="col" className={styles["col-number"]}>
              מס׳
            </th>
          ) : null}
          <th scope="col">שחקן</th>
          <th scope="col" className={styles["col-events"]}>
            אירועים
          </th>
        </tr>
      </thead>
      <tbody>
        {side.rows.map((row) => (
          <Tr key={row.line} tint={row.substitute}>
            {side.showNumbers ? (
              <Td className={styles.number}>
                <span className={styles["number-cell"]}>
                  {row.number === null ? <span className="sr-only">מספר לא ידוע</span> : row.number}
                  <Badges row={row} />
                </span>
              </Td>
            ) : null}
            <Th scope="row" className={styles["name-th"]}>
              <span className={styles["name-cell"]}>
                <span>
                  <Name row={row} />
                  <NoteRef number={at[sideRowPlace(side.side, row.line)]} />
                </span>
                {side.showNumbers ? null : <Badges row={row} />}
              </span>
            </Th>
            <Td>
              {row.events.map((e) => (
                <span key={e.key} className={styles.event}>
                  <EventIcon kind={e.kind} label={e.label} />
                  <span dir="ltr">{e.minuteText}</span>
                  {e.suffix ? <span className={styles["event-note"]}>{e.suffix}</span> : null}
                </span>
              ))}
            </Td>
          </Tr>
        ))}
      </tbody>
    </DataTable>
  );
}

/** The bench line under one table. */
export function LineupNotes({ side }: { side: LineupSide }) {
  if (side.benchItems.length === 0) return null;
  return (
    <p className={styles.note}>
      על הספסל:{" "}
      {side.benchItems.map((item, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the same name can repeat; the list never reorders
        <span key={i}>
          {i > 0 ? ", " : null}
          <NameLink href={item.href}>{item.name}</NameLink>
          {item.rest}
        </span>
      ))}
    </p>
  );
}
