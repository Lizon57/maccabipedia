import { MaybeLink } from "@/components/ui/maybe-link";
import { TrophyIcon } from "@/components/ui/trophy-icon";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import type { GameCardEdge, GameCardModel, GameCardRow } from "@/lib/season/game-card";
import styles from "./game-card.module.css";

const EDGE: Record<GameCardEdge, string | undefined> = {
  win: styles.win,
  loss: styles.loss,
  plain: "",
};

function TeamRow({ row }: { row: GameCardRow }) {
  return (
    <span className={row.winner ? `${styles.team} ${styles.winner}` : styles.team}>
      {row.trophy && (
        <span className={styles.trophy}>
          <TrophyIcon className={styles["trophy-icon"]} />
        </span>
      )}
      <span className={styles.name}>
        <ValueOrUnknown value={row.unknown ? null : <bdi>{row.name}</bdi>} />
      </span>
      {row.decided !== null && (
        <span className={styles.decided} aria-hidden="true">
          ({row.decided})
        </span>
      )}
      <span className={styles.score}>{row.score ?? "–"}</span>
    </span>
  );
}

/** One game as a card, the whole of it the link to the game. It has no `aria-label`: its accessible
 * name is its own text in reading order (date, stage, teams and scores); screen readers also hear the
 * title words (the trophy says it to the eye) and the result in words. The card fills its grid cell. */
export function GameCard({ card }: { card: GameCardModel }) {
  return (
    <MaybeLink href={card.href} className={`${styles.card} ${EDGE[card.edge]}`}>
      <span className={styles.date}>{card.date}</span>
      <span className={styles.stage}>{card.stage}</span>
      {card.rows.map((row) => (
        <TeamRow key={row.name} row={row} />
      ))}
      {card.title !== null && <span className="sr-only">{card.title}</span>}
      <span className="sr-only">{card.spoken}</span>
    </MaybeLink>
  );
}
