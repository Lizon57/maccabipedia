import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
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
  single,
}: {
  name: string;
  /** null shows "לא ידוע". */
  coach: string | null;
  single: boolean;
}) {
  return (
    <div className={styles.heading}>
      <h3 className={single ? styles.name : `${styles.name} ${styles.tabbed}`}>{name}</h3>
      <p className={styles.coach}>
        מאמן: <ValueOrUnknown value={coach} />
      </p>
    </div>
  );
}
