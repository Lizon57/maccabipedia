import type { LegendGroup } from "@/components/ui/legend";
import { MaybeLink } from "@/components/ui/links/maybe-link";
import { TrophyDisc } from "@/components/ui/trophy-disc";
import { ValueOrUnknown } from "@/components/ui/value-or-unknown";
import { cx } from "@/lib/cx";
import type { GameCardEdge, GameCardModel, GameCardRow } from "@/lib/game-card";
import { RESULT_LABEL } from "@/lib/labels";
import styles from "./game-card.module.css";

const EDGE: Record<GameCardEdge, string | undefined> = {
  win: styles.win,
  loss: styles.loss,
  plain: "",
};

const RESULTS = ["win", "draw", "loss"] as const;

/** What the line under a card says: a plain edge with a score is a draw; with none it is no result. */
function edgeResult(card: GameCardModel): (typeof RESULTS)[number] | null {
  if (card.edge !== "plain") return card.edge;
  return card.rows[0].score === null ? null : "draw";
}

/** The legend of a list of cards: the colours of their bottom lines, only those on the page. */
export function edgeLegend(cards: readonly GameCardModel[]): LegendGroup[] {
  const shown = new Set(cards.map(edgeResult));
  const entries = RESULTS.filter((result) => shown.has(result)).map((result) => ({
    key: result,
    sign: <span className={cx(styles.sign, styles[`sign-${result}`])} aria-hidden="true" />,
    label: RESULT_LABEL[result],
  }));
  return entries.length === 0 ? [] : [{ key: "edge", entries }];
}

function TeamRow({ row }: { row: GameCardRow }) {
  return (
    <span className={cx(styles.team, row.winner && styles.winner)}>
      {row.trophy && <TrophyDisc className={styles.trophy} />}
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
    <MaybeLink href={card.href} className={cx(styles.card, EDGE[card.edge])}>
      <span className={styles.date}>{card.date}</span>
      {card.stage !== null && <span className={styles.stage}>{card.stage}</span>}
      <TeamRow row={card.rows[0]} />
      <TeamRow row={card.rows[1]} />
      {card.title !== null && <span className="sr-only">{card.title}</span>}
      <span className="sr-only">{card.spoken}</span>
    </MaybeLink>
  );
}
