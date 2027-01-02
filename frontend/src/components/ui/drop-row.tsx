import { type DropLocal, DropPick } from "@/components/ui/drop-pick";
import { cx } from "@/lib/cx";
import type { Drop } from "@/lib/drop";
import styles from "./drop-row.module.css";

type Props = {
  drops: readonly Drop[];
  /** For one drop-down whose choice is not in the address. */
  local?: DropLocal;
  /** The list these filter, on a page of several (`DropAddress` has the page's own). */
  anchor?: string;
  className?: string;
};

/** Filters as drop-downs in one row, each under its name (T197): it wraps, never scrolls sideways.
 * One with a chosen filter is blue. A change of the address needs a `DropAddress` round the page's
 * rows (`ui/drop-pick`). */
export function DropRow({ drops, local, anchor, className }: Props) {
  return (
    <div className={cx(styles.row, className)}>
      {drops.map((drop) => (
        <div key={drop.key} className={styles.drop}>
          {/* The button says the name itself. */}
          <span aria-hidden="true" className={styles.name}>
            {drop.label}
          </span>
          <DropPick drop={drop} local={local} anchor={anchor} className={styles.button} />
        </div>
      ))}
    </div>
  );
}
