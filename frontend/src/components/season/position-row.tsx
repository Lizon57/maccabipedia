import { NamesLine } from "@/components/ui/links/names-line";
import type { NoteNumbers } from "@/lib/notes/notes";
import { playerPlace } from "@/lib/notes/places";
import { positionHeadingId } from "@/lib/season/section-ids";
import type { PositionRowModel } from "@/lib/season/squad";
import { type DrawnIcons, PlayerCard } from "./player-card";
import styles from "./position-row.module.css";
import { WordsText } from "./words";

/** One position: its name and player count, the cards, then the few-games line. */
export function PositionRow({
  row,
  topScorerLabel,
  icons,
  notes,
}: {
  row: PositionRowModel;
  topScorerLabel: string;
  icons: DrawnIcons;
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
                icons={icons}
                note={notes[playerPlace(card.id)]}
              />
            ))}
          </ul>
        )}
        {row.few !== null && (
          <div className={styles.few}>
            <NamesLine
              label={row.few.prefix}
              items={row.few.items.map((item) => ({
                name: item.name,
                href: item.href,
                number: item.number,
                after: item.note === null ? null : `(${item.note})`,
              }))}
            />
          </div>
        )}
      </div>
    </section>
  );
}
