import styles from "./player-icons.module.css";

/** A shirt number off a card's top corner. A card changes its colours with `--badge-bg` and
 * `--badge-fg`. */
export function NumberBadge({ number }: { number: number | string }) {
  return <span className={styles["number-badge"]}>{number}</span>;
}
