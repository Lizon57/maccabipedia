import type { LegendItem } from "@/lib/legend";
import styles from "./legend.module.css";
import { PlayerIcon } from "./player-icons";
import { TrophyIcon } from "./trophy-icon";

/** What the icons and the yellow marks mean; only what the page shows. Shared by the season squad
 * and the player page. */
export function Legend({ items }: { items: LegendItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className={styles.legend} aria-label="מקרא">
      {items.map((item) => (
        <li key={item.key} className={styles["legend-item"]}>
          {item.kind === "icon" && item.icon !== undefined ? (
            <PlayerIcon kind={item.icon} named={false} />
          ) : item.kind === "trophy" ? (
            <span className={styles.trophy}>
              <TrophyIcon />
            </span>
          ) : (
            <span className={styles.key} aria-hidden="true" />
          )}
          {item.label}
        </li>
      ))}
    </ul>
  );
}
