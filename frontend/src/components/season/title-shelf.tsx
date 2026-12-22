import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import type { ShelfCard } from "@/lib/season/hero";
import styles from "./title-shelf.module.css";

/** A line-art cup, decorative: the word on the card says what it means. */
function CupIcon() {
  return (
    <svg
      className={styles.icon}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 4h8v6a4 4 0 0 1-8 0z" />
      <path d="M8 6H4v1a4 4 0 0 0 4 4" />
      <path d="M16 6h4v1a4 4 0 0 1-4 4" />
      <path d="M12 14v4" />
      <path d="M8 20h8" />
    </svg>
  );
}

/** The season's titles and stages reached: one card per official competition, in the order the
 * API sends. A won card is yellow with a cup; the others are outlined. Not links. */
export function TitleShelf({ cards }: { cards: readonly ShelfCard[] }) {
  if (cards.length === 0) return null;
  return (
    <ul className={styles.shelf} aria-label="הישגי העונה">
      {cards.map((card) => (
        <li key={card.name} className={`${styles.card} ${card.won ? styles.won : styles.plain}`}>
          {card.won && <CupIcon />}
          <span className={styles.name}>{card.name}</span>
          <span className={styles.text}>
            <ValueOrUnknown value={card.text} />
          </span>
        </li>
      ))}
    </ul>
  );
}
