import { SectionCard } from "@/components/ui/section-card";
import { Tabs } from "@/components/ui/tabs";
import type { LineupSide } from "@/lib/game/lineups";
import { EventIcon } from "./event-icons";
import { LineupNotes, LineupTable } from "./lineup-table";
import styles from "./lineups-section.module.css";
import { TeamHeading } from "./team-heading";

const TITLE_ID = "lineups-title";

/** "הרכבים": a table per team. Phones pick the team with the pills; from 48rem (and without
 * JavaScript) both show, Maccabi first. */
export function LineupsSection({ sides }: { sides: LineupSide[] }) {
  const single = sides.length === 1;
  const tabs = sides.map((side) => ({
    key: side.side,
    label: side.teamName,
    name: side.teamName,
    content: (
      <div className={styles.team}>
        <TeamHeading name={side.teamName} coach={side.coach} single={single} />
        <LineupTable side={side} />
        <LineupNotes side={side} />
        {side.hasUnknownMinute ? <p className={styles.footnote}>* דקה לא ידועה</p> : null}
      </div>
    ),
  }));
  return (
    <SectionCard id={TITLE_ID} title="הרכבים" bare>
      {single ? (
        <div>{tabs[0]?.content}</div>
      ) : (
        <Tabs label="בחירת קבוצה" tabs={tabs} wide="columns" />
      )}
      <p className={styles.legend}>
        <span className={styles["legend-item"]}>
          <EventIcon kind="glove" />
          שוער
        </span>
        <span className={styles["legend-item"]}>
          <EventIcon kind="captain" />
          קפטן
        </span>
        <span className={styles["legend-item"]}>
          <span className={styles.swatch} />
          נכנס מהספסל
        </span>
      </p>
    </SectionCard>
  );
}
