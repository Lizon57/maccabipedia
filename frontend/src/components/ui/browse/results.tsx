import type { ReactNode } from "react";
import { MoreLink } from "@/components/ui/links/more-link";
import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import type { ResultsModel } from "@/lib/browse";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import styles from "./results.module.css";

export type ResultsWords = {
  /** The empty answer: its heading, its line and the button that clears. */
  empty: { title: string; text: string; all: string };
  /** "עוד שירים": how many are left follows it. */
  more: string;
};

type Props<T> = {
  model: ResultsModel<T>;
  /** The portal with nothing filtered. */
  clearHref: string;
  words: ResultsWords;
  /** One tile, with its key. */
  tile: (tile: T) => ReactNode;
};

/** The results, instead of the shelves, when anything is filtered: how many, a link to clear, the
 * tiles (twenty, then forty more at each press), or the empty answer. It only draws what it is
 * given: how the filter was chosen is not its business. */
export function Results<T>({ model, clearHref, words, tile }: Props<T>) {
  const { tiles, more } = model;
  return (
    <section id="results" className={styles.results} aria-labelledby="results-title">
      <div className={styles.found}>
        <h2 id="results-title" className={styles.count}>
          {model.found}
        </h2>
        <SiteLink href={clearHref} className={styles.clear}>
          ניקוי הסינון
        </SiteLink>
      </div>
      {tiles.length === 0 ? (
        <div className={styles.none}>
          <h3 className={styles["none-title"]}>{words.empty.title}</h3>
          <p>{words.empty.text}</p>
          <SiteLink href={clearHref} className={cx(pill("accent"), styles.all)}>
            {words.empty.all}
          </SiteLink>
        </div>
      ) : (
        <ul className={styles.grid}>{tiles.map(tile)}</ul>
      )}
      {more !== null && (
        <div className={styles.more}>
          <MoreLink
            href={more.href}
            focusId={more.focusId}
            className={cx(pill("white"), styles["more-link"])}
          >
            {words.more} ({formatNumber(more.left)})
          </MoreLink>
        </div>
      )}
    </section>
  );
}
