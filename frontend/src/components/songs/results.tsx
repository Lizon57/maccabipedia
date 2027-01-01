import { MoreLink } from "@/components/ui/links/more-link";
import { SiteLink } from "@/components/ui/links/site-link";
import { pill } from "@/components/ui/pill";
import { PosterTile } from "@/components/ui/tile/poster-tile";
import { SongGround } from "@/components/ui/tile/song-ground";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { paths } from "@/lib/routes";
import { cardId, type ResultsModel } from "@/lib/songs/model";
import styles from "./results.module.css";

type Props = {
  model: ResultsModel;
};

/** The results, instead of the shelves, when anything is filtered: how many, a link to clear, the
 * cards (twenty, then forty more at each press), or the empty answer. It only draws what it is
 * given: how the filter was chosen is not its business. */
export function Results({ model }: Props) {
  const { tiles, more } = model;
  return (
    <section id="results" className={styles.results} aria-labelledby="results-title">
      <div className={styles.found}>
        <h2 id="results-title" className={styles.count}>
          {model.found}
        </h2>
        <SiteLink href={paths.songs()} className={styles.clear}>
          ניקוי הסינון
        </SiteLink>
      </div>
      {tiles.length === 0 ? (
        <div className={styles.none}>
          <h3 className={styles["none-title"]}>לא מצאנו שיר כזה</h3>
          <p>אפשר לחפש גם לפי המנגינה המקורית או לנקות את הסינון.</p>
          <SiteLink href={paths.songs()} className={cx(pill("accent"), styles.all)}>
            לכל השירים
          </SiteLink>
        </div>
      ) : (
        <ul className={styles.grid}>
          {tiles.map((tile) => (
            <PosterTile
              key={tile.id}
              id={cardId(tile)}
              tile={tile}
              ground={<SongGround picture={tile.picture} />}
            />
          ))}
        </ul>
      )}
      {more !== null && (
        <div className={styles.more}>
          <MoreLink
            href={more.href}
            focusId={more.focusId}
            className={cx(pill("white"), styles["more-link"])}
          >
            עוד שירים ({formatNumber(more.left)})
          </MoreLink>
        </div>
      )}
    </section>
  );
}
