import { EventIcon } from "@/components/ui/event-icons";
import { type LegendGroup, LegendSwatch } from "@/components/ui/legend";
import type { LineupSide } from "@/lib/game/lineups";
import type { NoteNumbers } from "@/lib/notes/notes";
import { LineupTable } from "./lineup-table";
import styles from "./lineups-section.module.css";
import { PeopleLine, TeamTables } from "./team-tables";

const TITLE_ID = "lineups-title";

const LEGEND: LegendGroup[] = [
  {
    key: "lineups",
    entries: [
      { key: "glove", sign: <EventIcon kind="glove" />, label: "שוער" },
      { key: "captain", sign: <EventIcon kind="captain" />, label: "קפטן" },
      { key: "bench", sign: <LegendSwatch kind="bench" />, label: "נכנס מהספסל" },
    ],
  },
];

/** "הרכבים": a table per team. Phones pick the team with the pills; from 48rem (and without
 * JavaScript) both show, Maccabi first. */
export function LineupsSection({ sides, at = {} }: { sides: LineupSide[]; at?: NoteNumbers }) {
  return (
    <TeamTables
      id={TITLE_ID}
      title="הרכבים"
      legend={LEGEND}
      wide="columns"
      sides={sides}
      at={at}
      teamClass={() => styles.team}
      table={(side) => <LineupTable side={side} at={at} />}
      under={(side) => (
        <>
          <PeopleLine label="על הספסל" people={side.bench} />
          {side.hasUnknownMinute ? <p className={styles.footnote}>* דקה לא ידועה</p> : null}
        </>
      )}
    />
  );
}
