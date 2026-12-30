import { Fragment, type ReactNode } from "react";
import { NameLink } from "@/components/ui/links/name-link";
import { NoteRef } from "@/components/ui/notes/note-ref";
import { NumberBadge } from "@/components/ui/number-badge";
import { cx } from "@/lib/cx";
import type { IconKind } from "@/lib/legend";
import type { PlayerCardModel } from "@/lib/season/squad";
import styles from "./player-card.module.css";
import { WordsText } from "./words";

/** The profile icons as drawn by the server: their code does not travel to the browser (T150). */
export type DrawnIcons = Partial<Record<IconKind, ReactNode>>;

/** One player: the number as a badge off the top corner, the name, then games, goals and the
 * profile icons. The same markup at every width; only the sizes and the word forms change. */
export function PlayerCard({
  card,
  topScorerLabel,
  icons,
  note,
}: {
  card: PlayerCardModel;
  topScorerLabel: string;
  icons: DrawnIcons;
  /** The number of the note about him, if the page has one. */
  note?: number;
}) {
  const nameClass = cx(styles.name, card.number === null && styles["no-number"]);
  return (
    <li
      className={cx(styles.card, card.topScorer && styles.top, card.href !== null && styles.linked)}
    >
      {card.number !== null && <NumberBadge number={card.number} />}
      {card.height === null ? (
        <span className={nameClass}>
          <NameLink href={card.href} cover>
            {card.name}
          </NameLink>
          <NoteRef number={note} />
        </span>
      ) : (
        <span className={styles.head}>
          {/* Cut to one line; the title keeps the whole name in reach. */}
          <span className={cx(nameClass, styles.cut)} title={card.name}>
            {card.href === null ? (
              <span>{card.name}</span>
            ) : (
              <NameLink href={card.href} cover>
                {card.name}
              </NameLink>
            )}
          </span>
          <NoteRef number={note} />
          <span className={styles.height}>
            <bdi>{card.height.value}</bdi> {card.height.unit}
          </span>
        </span>
      )}
      <span className={styles.line}>
        <span className={styles.stats}>
          <span className={styles.part}>
            <WordsText words={card.games} />
          </span>
          {card.scored !== null && (
            <>
              {" · "}
              <span className={styles.part}>
                {card.topScorer ? (
                  <mark className={styles.mark}>
                    {card.scored}
                    <span className="sr-only"> ({topScorerLabel})</span>
                  </mark>
                ) : (
                  card.scored
                )}
              </span>
            </>
          )}
          {card.clean !== null && (
            <>
              {" · "}
              <span className={styles.part}>
                <WordsText words={card.clean} />
              </span>
            </>
          )}
        </span>
        {card.icons.length > 0 && (
          <span className={styles.icons}>
            {card.icons.map((kind) => (
              <Fragment key={kind}>{icons[kind]}</Fragment>
            ))}
          </span>
        )}
      </span>
    </li>
  );
}
