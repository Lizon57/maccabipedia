import Link from "next/link";
import type { GameLink, Sport } from "@/lib/api/types";
import { shortDate } from "@/lib/format";
import { links } from "@/lib/routes";
import styles from "./game-link-card.module.css";

type Props = {
  /** "hero": a small outlined link on the navy band. "row": a card on the page background. */
  variant: "hero" | "row";
  direction: "previous" | "next";
  sport: Sport;
  game: GameLink;
};

const WORD = { previous: "הקודם", next: "הבא" } as const;

/** A link to the previous or the next game: the direction, the date and the opponent. No score
 * and no result: they are on that game's own page. Arrows are decoration. */
export function GameLinkCard({ variant, direction, sport, game }: Props) {
  const date = <bdi dir="ltr">{shortDate(game.played_on)}</bdi>;
  const arrow = <span aria-hidden="true">{direction === "previous" ? "→ " : " ←"}</span>;
  const word =
    direction === "previous" ? (
      <>
        {arrow}
        {WORD.previous}
      </>
    ) : (
      <>
        {WORD.next}
        {arrow}
      </>
    );
  const classes = [styles.card, styles[variant], direction === "next" ? styles.next : ""]
    .filter(Boolean)
    .join(" ");
  const body =
    variant === "hero" ? (
      <>
        <span className={styles.meta}>
          {direction === "previous" ? (
            <>
              {word} · {date}
            </>
          ) : (
            <>
              {date} · {word}
            </>
          )}
        </span>
        <span className={styles.name}>{game.opponent.name}</span>
      </>
    ) : (
      <>
        <span className={styles.meta}>{word}</span>
        <span className={styles.line}>
          <span className={styles.name}>{game.opponent.name}</span>
          <span className={styles.meta}> · </span>
          <span className={styles.date}>{date}</span>
        </span>
      </>
    );
  const href = links.game(sport, game.id);
  // The game page is always built; fall back to a plain box should that ever change.
  return href === null ? (
    <div className={classes}>{body}</div>
  ) : (
    <Link href={href} className={classes}>
      {body}
    </Link>
  );
}
