import { Fragment } from "react";
import { NameLink } from "@/components/ui/name-link";
import type { NoteNumbers } from "@/lib/notes/notes";
import { playerPlace } from "@/lib/notes/places";
import { positionHeadingId } from "@/lib/season/section-ids";
import type { PositionRow as PositionRowModel } from "@/lib/season/squad";
import { PlayerCard } from "./player-card";
import styles from "./position-row.module.css";
import { WordsText } from "./words";

/** One position: its name and player count, the cards, then the few-games line. */
export function PositionRow({
  row,
  topScorerLabel,
  notes,
}: {
  row: PositionRowModel;
  topScorerLabel: string;
  notes: NoteNumbers;
}) {
  const headingId = positionHeadingId(row.key);
  return (
    <section className={styles.row} aria-labelledby={headingId}>
      <h3 id={headingId} className={styles.title}>
        {row.title}
        <small className={styles.count}>
          <WordsText words={row.count} />
        </small>
      </h3>
      <div className={styles.body}>
        {row.cards.length > 0 && (
          <ul className={styles.cards}>
            {row.cards.map((card) => (
              <PlayerCard
                key={card.id}
                card={card}
                topScorerLabel={topScorerLabel}
                note={notes[playerPlace(card.id)]}
              />
            ))}
          </ul>
        )}
        {row.few !== null && (
          <p className={styles.few}>
            {row.few.prefix}:{" "}
            {row.few.items.map((item, index, all) => (
              // The comma ends its item, so it never starts a line; the space between may break.
              <Fragment key={item.id}>
                {index > 0 && " "}
                <span className={styles.item}>
                  {item.number !== null && (
                    <strong className={styles["item-number"]}>{item.number} </strong>
                  )}
                  <NameLink href={item.href}>{item.name}</NameLink>
                  {item.note !== null && ` (${item.note})`}
                  {index < all.length - 1 && ","}
                </span>
              </Fragment>
            ))}
          </p>
        )}
      </div>
    </section>
  );
}
