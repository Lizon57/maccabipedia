import { Fragment } from "react";
import { MaybeLink } from "@/components/ui/maybe-link";
import { TrophyIcon } from "@/components/ui/trophy-icon";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import { nameParts } from "@/lib/game/hero";
import type { GameCardEdge, GameCardModel, GameCardRow } from "@/lib/season/game-card";
import styles from "./game-card.module.css";

const EDGE: Record<GameCardEdge, string | undefined> = {
  win: styles.win,
  loss: styles.loss,
  plain: "",
};

/** A team name that may break after "/" as well as at spaces, isolated so that an English or
 * mixed name keeps its own direction. */
function Name({ name }: { name: string }) {
  return (
    <bdi>
      {nameParts(name).map((part, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one fixed name
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </bdi>
  );
}

function TeamRow({ row }: { row: GameCardRow }) {
  return (
    <span className={row.winner ? `${styles.team} ${styles.winner}` : styles.team}>
      <span className={styles.name}>
        <ValueOrUnknown value={row.unknown ? null : <Name name={row.name} />} />
      </span>
      {row.trophy && (
        <span className={styles.trophy}>
          <TrophyIcon className={styles["trophy-icon"]} />
        </span>
      )}
      <span className={styles.score}>{row.score ?? "–"}</span>
    </span>
  );
}

/** One game as a card, the whole of it the link to the game. It has no `aria-label`: its accessible
 * name is its own text in reading order (date, stage, teams and scores, title words, note), then the result in
 * words for screen readers. The card fills its grid cell. */
export function GameCard({ card }: { card: GameCardModel }) {
  return (
    <MaybeLink href={card.href} className={`${styles.card} ${EDGE[card.edge]}`}>
      <span className={styles.date}>{card.date}</span>
      <span className={styles.stage}>{card.stage}</span>
      {card.rows.map((row) => (
        <TeamRow key={row.name} row={row} />
      ))}
      {card.title !== null && <span className={styles.title}>{card.title}</span>}
      {card.note !== null && <span className={styles.note}>{card.note}</span>}
      {card.spoken !== null && <span className="sr-only">{card.spoken}</span>}
    </MaybeLink>
  );
}
