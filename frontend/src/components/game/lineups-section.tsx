import { EventIcon } from "@/components/ui/event-icons";
import { type LegendGroup, LegendSwatch } from "@/components/ui/legend";
import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs";
import type { LineupSide } from "@/lib/game/lineups";
import type { NoteNumbers } from "@/lib/notes/notes";
import { sideCoachPlace } from "@/lib/notes/places";
import { LineupNotes, LineupTable } from "./lineup-table";
import styles from "./lineups-section.module.css";
import { TeamHeading, TeamTabLabel } from "./team-heading";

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
  const single = sides.length === 1;
  const tabs = sides.map((side) => ({
    key: side.side,
    label: <TeamTabLabel name={side.teamName} />,
    name: side.teamName,
    content: (
      <div className={styles.team}>
        <TeamHeading
          name={side.teamName}
          coach={side.coach}
          single={single}
          note={at[sideCoachPlace(side.side)]}
        />
        <LineupTable side={side} at={at} />
        <LineupNotes side={side} />
        {side.hasUnknownMinute ? <p className={styles.footnote}>* דקה לא ידועה</p> : null}
      </div>
    ),
  }));
  return (
    <SectionCard id={TITLE_ID} title="הרכבים" legend={LEGEND}>
      {single ? (
        <div>{tabs[0]?.content}</div>
      ) : (
        <Tabs label="בחירת קבוצה" tabs={tabs} wide="columns" />
      )}
    </SectionCard>
  );
}
