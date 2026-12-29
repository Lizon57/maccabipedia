import styles from "./number-badge.module.css";

/** A shirt number off a card's top corner. A card changes its colours with `--badge-bg` and
 * `--badge-fg`. */
export function NumberBadge({ number }: { number: number | string }) {
  return <span className={styles.badge}>{number}</span>;
}
