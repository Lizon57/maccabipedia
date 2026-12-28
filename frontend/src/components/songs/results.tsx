import { MoreLink } from "@/components/ui/more-link";
import { pill } from "@/components/ui/pill";
import { SiteLink } from "@/components/ui/site-link";
import { SongCard } from "@/components/ui/song-card";
import type { SongRow } from "@/lib/api/types";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { paths } from "@/lib/routes";
import { FIRST_SHOWN, type Filters, MORE_SHOWN, withFilters } from "@/lib/songs/filters";
import styles from "./results.module.css";

type Props = {
  matches: readonly SongRow[];
  filters: Filters;
  pictureOf: (song: SongRow) => string | null;
};

/** The id of a card in the results, which the focus after "עוד שירים" looks for. */
export const cardId = (song: SongRow) => `song-${song.id}`;

/** "N שירים" in Hebrew: "שיר אחד" for one. */
export function foundText(count: number): string {
  return count === 1 ? "שיר אחד" : `${formatNumber(count)} שירים`;
}

/** The results, instead of the shelves, when anything is filtered: how many, a link to clear, the
 * cards (twenty, then forty more at each press), or the empty answer. It only draws what it is
 * given: how the filter was chosen is not its business. */
export function Results({ matches, filters, pictureOf }: Props) {
  const shown = matches.slice(0, filters.show);
  const left = matches.length - shown.length;
  const next = shown.length === 0 ? null : matches[shown.length];
  const without = {
    season: filters.season !== null,
    sport: filters.sport !== null,
    organisation: filters.org !== null,
  };
  const more = paths.songs(
    withFilters(filters, {
      show: filters.show === FIRST_SHOWN ? FIRST_SHOWN + MORE_SHOWN : filters.show + MORE_SHOWN,
    }),
  );
  return (
    <section id="results" className={styles.results} aria-labelledby="results-title">
      <div className={styles.found}>
        <h2 id="results-title" className={styles.count}>
          {foundText(matches.length)}
        </h2>
        <SiteLink href={paths.songs()} className={styles.clear}>
          ניקוי הסינון
        </SiteLink>
      </div>
      {matches.length === 0 ? (
        <div className={styles.none}>
          <h3 className={styles["none-title"]}>לא מצאנו שיר כזה</h3>
          <p>אפשר לחפש גם לפי המנגינה המקורית או לנקות את הסינון.</p>
          <SiteLink href={paths.songs()} className={cx(pill("accent"), styles.all)}>
            לכל השירים
          </SiteLink>
        </div>
      ) : (
        <ul className={styles.grid}>
          {shown.map((song) => (
            <li key={song.id}>
              <SongCard song={song} picture={pictureOf(song)} id={cardId(song)} without={without} />
            </li>
          ))}
        </ul>
      )}
      {left > 0 && next !== undefined && next !== null && (
        <div className={styles.more}>
          <MoreLink
            href={more}
            focusId={cardId(next)}
            className={cx(pill("white"), styles["more-link"])}
          >
            עוד שירים ({formatNumber(left)})
          </MoreLink>
        </div>
      )}
    </section>
  );
}
