import { cx } from "@/lib/cx";
import { AdjacentCard, type AdjacentItem } from "./adjacent-card";
import styles from "./adjacent-nav.module.css";

type Props = {
  /** The nav's accessible name ("משחקים סמוכים", "עונות סמוכות"). */
  label: string;
  /** "hero": in the hero's top row (48rem and up). "row": under the hero (below 48rem). The
   * copy not meant for the width is display: none, so only one is read and tabbed. */
  variant: "hero" | "row";
  words: { previous: string; next: string };
  previous: AdjacentItem | null;
  next: AdjacentItem | null;
};

/** Previous at the start and next at the end; a missing previous leaves the start slot empty.
 * A lone link sits at the end side in the hero, and takes the whole row on a phone (the owner's
 * rules). Nothing at all when both are missing. */
export function AdjacentNav({ label, variant, words, previous, next }: Props) {
  if (previous === null && next === null) return null;
  return (
    <nav aria-label={label} className={cx(styles.nav, styles[variant])}>
      {previous !== null && (
        <div className={next === null ? styles["previous-alone"] : styles.previous}>
          <AdjacentCard
            variant={variant}
            direction="previous"
            word={words.previous}
            item={previous}
          />
        </div>
      )}
      {next !== null && (
        <div className={styles.next}>
          <AdjacentCard variant={variant} direction="next" word={words.next} item={next} />
        </div>
      )}
    </nav>
  );
}
