import type { LegendItem } from "@/lib/season/squad";
import { PlayerIcon } from "./player-icons";
import styles from "./squad-section.module.css";

/** What the icons and the yellow mark on the cards mean; only what the season shows. */
export function SquadLegend({ items }: { items: LegendItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className={styles.legend} aria-label="מקרא">
      {items.map((item) => (
        <li key={item.key} className={styles["legend-item"]}>
          {item.kind === "icon" && item.icon !== undefined ? (
            <PlayerIcon kind={item.icon} named={false} />
          ) : (
            <span className={styles.key} aria-hidden="true" />
          )}
          {item.label}
        </li>
      ))}
    </ul>
  );
}
