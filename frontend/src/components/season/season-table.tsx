"use client";

import type { CSSProperties } from "react";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import { SiteLink } from "@/components/ui/links/site-link";
import { ShowAll } from "@/components/ui/lists/show-all";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { DataTable } from "@/components/ui/table/data-table";
import { cx } from "@/lib/cx";
import {
  SIDE_SCROLL_HINT,
  TABLE_NOTES_LABEL,
  TABLE_PLACE_HEAD,
  TABLE_TEAM_HEAD,
  UNKNOWN,
} from "@/lib/labels";
import { links } from "@/lib/routes";
import {
  type TableColumnModel,
  type TableModel,
  type TableRowData,
  windowGroups,
} from "@/lib/season/tables";
import styles from "./tables-section.module.css";

function Cell({ text }: { text: string | null }) {
  if (text !== null) return <>{text}</>;
  return (
    <>
      <span aria-hidden="true">–</span>
      <span className="sr-only">{UNKNOWN}</span>
    </>
  );
}

// Plain `th` and `td`, one class at most: the table's cells are styled from `.block` in the CSS, so
// a table is not a wall of class names (the season page's HTML is held to a size).
function Head({ column }: { column: TableColumnModel }) {
  return (
    <th scope="col" className={cx(styles.number, column.phoneHidden && styles["phone-hidden"])}>
      <span className={styles.short} aria-hidden="true">
        {column.short}
      </span>
      <span className={styles.full}>{column.full}</span>
    </th>
  );
}

function Row({
  row: [place, name, opponentId, cells],
  maccabi,
  table,
  note,
}: {
  row: TableRowData;
  maccabi: boolean;
  table: TableModel;
  note: number | undefined;
}) {
  const href = opponentId === null ? null : links.opponent(table.sport, opponentId);
  return (
    <tr className={maccabi ? styles.maccabi : undefined}>
      <td className={styles.place}>{place}</td>
      <th scope="row" className={styles.team}>
        {href === null ? name : <SiteLink href={href}>{name}</SiteLink>}
        <NoteRef number={note} />
      </th>
      {table.columns.map((column, i) => (
        <td key={column.key} className={column.phoneHidden ? styles["phone-hidden"] : undefined}>
          <Cell text={cells[i] ?? null} />
        </td>
      ))}
    </tr>
  );
}

/** One table: a navy strip (the stage and the place pill) over the column heads, then the rows
 * in groups, a heading above each (a red line above the teams going down). Closed it draws the window of rows round Maccabi; "הצג הכל"
 * draws them all. Open or not is kept for the visit (Back). `note`: of Maccabi's row. */
export function SeasonTable({ table, note }: { table: TableModel; note?: number }) {
  const [open, setOpen] = useVisitState<boolean>(`table-open|${table.panelId}`, false);
  const [start, stop] = table.window;
  const total = table.groups.reduce((sum, group) => sum + group.rows.length, 0);
  const more = total > stop - start;
  const groups = windowGroups(table.groups, open ? 0 : start, open ? total : stop);
  const span = table.columns.length + 2;
  return (
    <div
      className={cx(styles.block, table.columns.at(-1)?.key === "points" && styles["points-last"])}
      style={{ "--columns": table.columns.length } as CSSProperties}
    >
      <DataTable
        caption={table.caption}
        hint={SIDE_SCROLL_HINT}
        fitsFrom16rem
        footer={
          more || table.notes.length > 0 ? (
            <>
              {more && <ShowAll open={open} onToggle={() => setOpen(!open)} name={table.caption} />}
              {table.notes.length > 0 && (
                <ul className={styles.notes} aria-label={TABLE_NOTES_LABEL}>
                  {table.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              )}
            </>
          ) : undefined
        }
      >
        <thead>
          <tr>
            <th colSpan={span} scope="colgroup" className={styles.strip}>
              <span className={styles["strip-row"]}>
                <span className={styles.stage}>{table.strip}</span>
                <span className={styles.pill}>{table.pill}</span>
              </span>
            </th>
          </tr>
          <tr>
            <th scope="col" className={styles.place}>
              <span aria-hidden="true">#</span>
              <span className="sr-only">{TABLE_PLACE_HEAD}</span>
            </th>
            <th scope="col" className={styles.team}>
              {TABLE_TEAM_HEAD}
            </th>
            {table.columns.map((column) => (
              <Head key={column.key} column={column} />
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.start}>
            {group.heading !== null && (
              <tr>
                <th
                  scope="rowgroup"
                  colSpan={span}
                  className={group.relegated ? styles.relegation : styles.group}
                >
                  {group.relegated ? (
                    <span className="sr-only">{group.heading}</span>
                  ) : (
                    group.heading
                  )}
                </th>
              </tr>
            )}
            {group.rows.map((row, i) => (
              <Row
                key={row[0]}
                row={row}
                maccabi={group.from + i === table.maccabi}
                table={table}
                note={group.from + i === table.maccabi ? note : undefined}
              />
            ))}
          </tbody>
        ))}
      </DataTable>
    </div>
  );
}
