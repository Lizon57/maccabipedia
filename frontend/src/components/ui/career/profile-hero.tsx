import type { ReactNode } from "react";
import { HeroBand } from "@/components/ui/hero-band";
import type { Sport } from "@/lib/api/types";
import type { CrumbItem } from "@/lib/crumbs";
import { DETAILS_TITLE } from "@/lib/labels";
import styles from "./profile-hero.module.css";

type Props = {
  sport: Sport;
  /** The id of the `<h1>`. */
  titleId: string;
  crumbs: CrumbItem[];
  /** The line under the breadcrumb. */
  accent: ReactNode;
  /** The strip at the foot of the band; see `HeroBand`. */
  facts?: ReactNode;
  /** What stands beside the name: a `PhotoCard` or a box. */
  card: ReactNode;
  name: string;
  /** Marks beside the name. */
  icons?: ReactNode;
  /** The line under the name. */
  sub?: ReactNode;
  /** The details panel, from 48rem; phones get it as a card under the band (`DetailsCard`).
   * Null: nothing is known, and there is no box. */
  panel: ReactNode;
};

/** The top of a page about one person or thing: the navy band with its card, its name (the
 * `<h1>`) and its details panel. */
export function ProfileHero({
  sport,
  titleId,
  crumbs,
  accent,
  facts,
  card,
  name,
  icons,
  sub,
  panel,
}: Props) {
  return (
    <HeroBand
      sport={sport}
      labelledBy={titleId}
      crumbs={crumbs}
      accent={accent}
      accentTone="white"
      facts={facts}
    >
      <div className={styles.hero}>
        <div className={styles.row}>
          {card}
          <div className={styles.id}>
            <div className={styles.name}>
              <h1 id={titleId} className={styles.title}>
                {name}
              </h1>
              {icons ? <span className={styles.icons}>{icons}</span> : null}
            </div>
            {sub ? <p className={styles.foreign}>{sub}</p> : null}
          </div>
          {panel === null ? null : (
            <section className={styles.panel} aria-label={DETAILS_TITLE}>
              {panel}
            </section>
          )}
        </div>
      </div>
    </HeroBand>
  );
}
