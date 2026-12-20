import type { GameLink, Sport } from "@/lib/api/types";
import styles from "./adjacent-games.module.css";
import { GameLinkCard } from "./game-link-card";

type Props = {
  /** "hero": in the hero's top row (48rem and up). "row": under the hero (below 48rem). The
   * copy not meant for the width is display: none, so only one is read and tabbed. */
  variant: "hero" | "row";
  sport: Sport;
  previous: GameLink | null;
  next: GameLink | null;
};

/** Previous game at the start, next game at the end, in fixed slots: a missing link leaves its
 * slot empty. Nothing at all when both are missing. */
export function AdjacentGames({ variant, sport, previous, next }: Props) {
  if (previous === null && next === null) return null;
  return (
    <nav aria-label="משחקים סמוכים" className={`${styles.nav} ${styles[variant]}`}>
      {previous !== null && (
        <div className={styles.previous}>
          <GameLinkCard variant={variant} direction="previous" sport={sport} game={previous} />
        </div>
      )}
      {next !== null && (
        <div className={styles.next}>
          <GameLinkCard variant={variant} direction="next" sport={sport} game={next} />
        </div>
      )}
    </nav>
  );
}
