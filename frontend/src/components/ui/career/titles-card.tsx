import { SiteLink } from "@/components/ui/links/site-link";
import { TrophyDisc } from "@/components/ui/trophy-disc";
import type { CareerModel } from "@/lib/career/model";
import styles from "./titles-card.module.css";

/** "10 תארים": a row per competition with its trophy, the count and the seasons. Shown twice (a
 * card of its own on phones, in the career section from 48rem); CSS shows one. */
export function TitlesCard({
  titles,
  headingId,
  level,
}: {
  titles: NonNullable<CareerModel["titles"]>;
  headingId?: string;
  /** The heading's level: 2 as a card of its own, 3 inside the career section. */
  level: 2 | 3;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className={styles.card}>
      <Heading id={headingId} className={styles.heading}>
        {titles.heading}
      </Heading>
      <ul className={styles.list}>
        {titles.rows.map((row) => (
          <li key={row.key} className={styles.item}>
            <TrophyDisc className={styles.trophy} />
            <div>
              <b className={styles.name}>
                {row.count === null ? null : `${row.count} · `}
                {row.name}
              </b>
              <p className={styles.seasons}>
                {row.seasons.map((season, at) => (
                  // The comma stays with its season, so no line starts with one.
                  <span key={season.label} className={styles.when}>
                    {season.href === null ? (
                      season.label
                    ) : (
                      <SiteLink href={season.href} className={styles.season}>
                        {season.label}
                      </SiteLink>
                    )}
                    {at < row.seasons.length - 1 && ","}
                  </span>
                ))}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
