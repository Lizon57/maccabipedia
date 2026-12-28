import { CornerBadge, cornerCard } from "@/components/season/corner-badge";
import { TrophyIcon } from "@/components/ui/trophy-icon";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import { cx } from "@/lib/cx";
import type { ShelfCard } from "@/lib/season/hero";
import { ShelfLink } from "./shelf-link";
import styles from "./title-shelf.module.css";

/** The season's titles and stages reached: one card per official competition, in the order the
 * API sends. A won card is yellow with a cup set into its corner; the others are outlined. A card
 * whose kind has a games tab is a link that opens it. */
export function TitleShelf({ cards }: { cards: readonly ShelfCard[] }) {
  if (cards.length === 0) return null;
  return (
    <ul className={styles.shelf} aria-label="הישגי העונה">
      {cards.map((card) => {
        const classes = cx(styles.card, card.won ? cx(styles.won, cornerCard) : styles.plain);
        const body = (
          <>
            {card.won && (
              <CornerBadge className={styles.cup}>
                <TrophyIcon />
              </CornerBadge>
            )}
            <span className={styles.name}>{card.name}</span>
            <span className={styles.text}>
              <ValueOrUnknown value={card.text} />
            </span>
          </>
        );
        return card.href === null ? (
          <li key={card.key} className={classes}>
            {body}
          </li>
        ) : (
          <li key={card.key} className={styles.item}>
            <ShelfLink href={card.href} className={cx(classes, styles.link)}>
              {body}
            </ShelfLink>
          </li>
        );
      })}
    </ul>
  );
}
