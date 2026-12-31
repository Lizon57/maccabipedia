import { NameLink } from "@/components/ui/links/name-link";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import { cx } from "@/lib/cx";
import styles from "./team-heading.module.css";

/** A team's name on its tab: a word wider than the tab breaks instead of widening the page. */
export function TeamTabLabel({ name }: { name: string }) {
  return <span className={styles["tab-name"]}>{name}</span>;
}

/** Above a team's table, in every sport: the team's name with its coach beside it. Where the tabs
 * already name the team (phones) only the coach shows; `single`: a team alone has no tabs. */
export function TeamHeading({
  name,
  coach,
  coachPage,
  single,
  note,
}: {
  name: string;
  /** null shows "לא ידוע". */
  coach: string | null;
  /** His coach page, when he has one. */
  coachPage: string | null;
  single: boolean;
  /** The number of the note about the coach, if the page has one. */
  note?: number;
}) {
  return (
    <div className={styles.heading}>
      <h3 className={cx(styles.name, !single && styles.tabbed)}>{name}</h3>
      <p className={styles.coach}>
        מאמן:{" "}
        {coach === null ? (
          <ValueOrUnknown value={null} />
        ) : (
          <NameLink href={coachPage}>{coach}</NameLink>
        )}
        <NoteRef number={note} />
      </p>
    </div>
  );
}
