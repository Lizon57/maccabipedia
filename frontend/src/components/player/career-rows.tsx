"use client";

import { Td, Th, Tr } from "@/components/ui/table/data-table";
import { type PackedCells, type PackedRow, unpackCell } from "@/lib/player/packed-rows";
import styles from "./career-table.module.css";
import { CellText } from "./cell-text";

// Client blocks only so that the browser gets the numbers once, small, and not the drawn cells a
// second time (T130); the server draws them all into the HTML, for print and for a reader without
// scripts.

/** The number cells of a row; the one at `strong` is bold. */
export function Cells({ cells, strong }: { cells: PackedCells; strong: number }) {
  return cells.map((cell, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: a cell is its column; they never reorder
    <Td key={i} numeric className={i === strong ? styles.strong : undefined}>
      <CellText cell={unpackCell(cell)} />
    </Td>
  ));
}

/** The competitions' rows under a season or a kind, which its row opens. */
export function SubRows({ rows, strong }: { rows: readonly PackedRow[]; strong: number }) {
  return rows.map(([label, cells], i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: the rows never reorder
    <Tr key={i} tint className={styles.sub}>
      <Th scope="row" sticky>
        <span className={styles["sub-label"]}>{label}</span>
      </Th>
      <Cells cells={cells} strong={strong} />
    </Tr>
  ));
}
