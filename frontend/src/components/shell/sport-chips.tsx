import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { CheckIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { SPORT_LABEL } from "@/lib/labels";
import { SPORTS } from "@/lib/params";
import styles from "./sport-chips.module.css";

/** "הענפים שלי": a static placeholder that holds the filter's place in the header. Not
 *  interactive and hidden from screen readers; the task that builds the filter designs it. */
export function SportChips({ className }: { className?: string }) {
  return (
    <div className={cx(styles.group, className)} aria-hidden="true">
      <span className={styles.label}>הענפים שלי</span>
      {SPORTS.map((sport) => {
        const Icon = BRANCH_ICON[sport];
        return (
          <span key={sport} className={styles.chip}>
            <span className={styles.box}>
              <CheckIcon size={14} />
            </span>
            <span className={styles.icon}>
              <Icon />
            </span>
            {SPORT_LABEL[sport]}
          </span>
        );
      })}
    </div>
  );
}
