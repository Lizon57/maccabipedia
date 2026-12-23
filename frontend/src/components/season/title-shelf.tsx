import { TrophyIcon } from "@/components/ui/trophy-icon";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import type { ShelfCard } from "@/lib/season/hero";
import styles from "./title-shelf.module.css";

/** The season's titles and stages reached: one card per official competition, in the order the
 * API sends. A won card is yellow with a cup; the others are outlined. Not links. */
export function TitleShelf({ cards }: { cards: readonly ShelfCard[] }) {
  if (cards.length === 0) return null;
  return (
    <ul className={styles.shelf} aria-label="הישגי העונה">
      {cards.map((card) => (
        <li key={card.name} className={`${styles.card} ${card.won ? styles.won : styles.plain}`}>
          {card.won && <TrophyIcon className={styles.icon} />}
          <span className={styles.name}>{card.name}</span>
          <span className={styles.text}>
            <ValueOrUnknown value={card.text} />
          </span>
        </li>
      ))}
    </ul>
  );
}
