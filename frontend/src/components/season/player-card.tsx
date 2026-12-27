import { NameLink } from "@/components/ui/name-link";
import { PlayerIcon } from "@/components/ui/player-icons";
import { cx } from "@/lib/cx";
import type { PlayerCard as PlayerCardModel } from "@/lib/season/squad";
import styles from "./player-card.module.css";
import { WordsText } from "./words";

/** One player: the number as a badge off the top corner, the name, then games, goals and the
 * profile icons. The same markup at every width; only the sizes and the word forms change. */
export function PlayerCard({
  card,
  topScorerLabel,
}: {
  card: PlayerCardModel;
  topScorerLabel: string;
}) {
  const nameClass = cx(styles.name, card.number === null && styles["no-number"]);
  return (
    <li className={card.topScorer ? `${styles.card} ${styles.top}` : styles.card}>
      {card.number !== null && <span className={styles.number}>{card.number}</span>}
      {card.height === null ? (
        <span className={nameClass}>
          <NameLink href={card.href}>{card.name}</NameLink>
        </span>
      ) : (
        <span className={styles.head}>
          {/* Cut to one line; the title keeps the whole name in reach. */}
          <span className={cx(nameClass, styles.cut)} title={card.name}>
            {card.href === null ? (
              <span>{card.name}</span>
            ) : (
              <NameLink href={card.href}>{card.name}</NameLink>
            )}
          </span>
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
              <PlayerIcon key={kind} kind={kind} />
            ))}
          </span>
        )}
      </span>
    </li>
  );
}
