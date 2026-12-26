import Link from "next/link";
import { DataTable } from "@/components/ui/data-table";
import { PageColumn } from "@/components/ui/page-column";
import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs";
import { cx } from "@/lib/cx";
import {
  SIDE_SCROLL_HINT,
  TABLE_NOTES_LABEL,
  TABLE_PLACE_HEAD,
  TABLE_TEAM_HEAD,
  TABLES_TABS_LABEL,
  UNKNOWN,
} from "@/lib/labels";
import { TABLES_HEADING } from "@/lib/season/section-ids";
import type {
  TableCell,
  TableColumnModel,
  TableModel,
  TableRowModel,
  TablesModel,
} from "@/lib/season/tables";
import styles from "./tables-section.module.css";

function Cell({ cell }: { cell: TableCell }) {
  if (cell.text !== null) return <>{cell.text}</>;
  return (
    <>
      <span aria-hidden="true">–</span>
      <span className="sr-only">{UNKNOWN}</span>
    </>
  );
}

// Plain `th` and `td`, one class at most: the table's cells are styled from `.block` in the CSS, so
// a table is not a wall of class names (the season page's HTML is held to a size, and the tabs
// send every table again as data).
function Head({ column }: { column: TableColumnModel }) {
  return (
    <th scope="col" className={column.phoneHidden ? styles["phone-hidden"] : undefined}>
      <span className={styles.short} aria-hidden="true">
        {column.short}
      </span>
      <span className={styles.full}>{column.full}</span>
    </th>
  );
}

function Row({ row, columns }: { row: TableRowModel; columns: TableColumnModel[] }) {
  return (
    <tr className={row.maccabi ? styles.maccabi : undefined}>
      <td className={styles.place}>{row.place}</td>
      <th scope="row" className={styles.team}>
        {row.href === null ? row.name : <Link href={row.href}>{row.name}</Link>}
      </th>
      {columns.map((column, i) => (
        <td key={column.key} className={column.phoneHidden ? styles["phone-hidden"] : undefined}>
          <Cell cell={row.cells[i] ?? { text: null }} />
        </td>
      ))}
    </tr>
  );
}

/** One table: a navy strip (the stage and the place pill) over the column heads, then the rows
 * in groups, a heading above each. Never more than the seven rows the API sent. */
function Table({ table }: { table: TableModel }) {
  const span = table.columns.length + 2;
  return (
    <div
      className={cx(styles.block, table.columns.at(-1)?.key === "points" && styles["points-last"])}
    >
      <DataTable
        caption={table.caption}
        hint={SIDE_SCROLL_HINT}
        fitsFrom16rem
        footer={
          table.notes.length > 0 ? (
            <ul className={styles.notes} aria-label={TABLE_NOTES_LABEL}>
              {table.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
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
        {table.groups.map((group) => (
          <tbody key={group.key}>
            {group.heading !== null && (
              <tr>
                <th scope="rowgroup" colSpan={span} className={styles.group}>
                  {group.heading}
                </th>
              </tr>
            )}
            {group.rows.map((row) => (
              <Row key={row.key} row={row} columns={table.columns} />
            ))}
          </tbody>
        ))}
      </DataTable>
    </div>
  );
}

/** "טבלאות": the league table and the others of the season, under a folding title bar, after the
 * squad and before the leaders. One tab per table (none for a single table), the first open. */
export function TablesSection({ model }: { model: TablesModel }) {
  const [only] = model.tables;
  return (
    <PageColumn className={styles.root}>
      <SectionCard id={TABLES_HEADING} title={model.title} bar fold={{ count: null }}>
        {!model.tabs && only !== undefined ? (
          <Table table={only} />
        ) : (
          <Tabs
            label={TABLES_TABS_LABEL}
            tabs={model.tables.map((table) => ({
              key: table.panelId,
              id: table.panelId,
              label: table.tabLabel,
              name: table.tabLabel,
              content: <Table table={table} />,
            }))}
          />
        )}
      </SectionCard>
    </PageColumn>
  );
}
