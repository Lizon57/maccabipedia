"use client";

import type { NoteNumbers } from "@/lib/notes/notes";
import { type PackedPosition, unpackPosition } from "@/lib/season/squad-data";
import type { DrawnIcons } from "./player-card";
import { PositionRow } from "./position-row";
import styles from "./squad-section.module.css";

/** The positions of the squad from their packed data (T150). It is a client block so the browser gets
 * the small data, not the drawn cards a second time; the server still draws every card into the
 * HTML. */
export function SquadRows({
  positions,
  topScorerLabel,
  icons,
  notes,
}: {
  positions: PackedPosition[];
  topScorerLabel: string;
  icons: DrawnIcons;
  notes: NoteNumbers;
}) {
  return (
    <div className={styles.rows}>
      {positions.map((position) => (
        <PositionRow
          key={position.key}
          row={unpackPosition(position)}
          topScorerLabel={topScorerLabel}
          icons={icons}
          notes={notes}
        />
      ))}
    </div>
  );
}
