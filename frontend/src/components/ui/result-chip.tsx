import type { Score } from "@/lib/api/types";
import styles from "./result-chip.module.css";
import { ScoreText } from "./score-text";

type Props = { score: Score | null; win: boolean };

/**
 * A score in a small chip for lists: yellow with navy digits for a Maccabi win, outlined for
 * anything else, "–" with no score. Colour is never the only signal: callers write the
 * result in words beside it. No result colours exist (no red, no green).
 */
export function ResultChip({ score, win }: Props) {
  return (
    <span className={`${styles.chip} ${win ? styles.win : styles.plain}`}>
      {score === null ? "–" : <ScoreText score={score} />}
    </span>
  );
}
