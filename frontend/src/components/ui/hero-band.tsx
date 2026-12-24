import type { ReactNode } from "react";
import type { Sport } from "@/lib/api/types";
import type { CrumbItem } from "@/lib/crumbs";
import styles from "./hero-band.module.css";
import { SPORT_ART } from "./hero-sport-art";
import { MaybeLink } from "./maybe-link";
import { PageColumn } from "./page-column";

type Props = {
  sport: Sport;
  /** The id of the hero's `<h1>` (in `children`); the section is labelled by it. */
  labelledBy: string;
  crumbs: CrumbItem[];
  /** A drawing of its own in place of the sport's court (the song page's music staff). It sits on
   * the end side of the 1200px column from 48rem, centred behind the text on phones. */
  art?: ReactNode;
  /** The yellow line under the breadcrumb. */
  accent: ReactNode;
  /** The accent line colour: "yellow" (the game page, the default) or "white". */
  accentTone?: "yellow" | "white";
  /** Shown in the top row on the end side, facing the breadcrumb. Hidden below 48rem. */
  topEnd?: ReactNode;
  /** The dark strip at the foot of the band (a `FactsList` with `tone="navy"`). */
  facts?: ReactNode;
  /** The hero's own rows, under the top row, inside the 1200px column. */
  children: ReactNode;
};

/** The navy hero band shared by the game and season pages (T08, T07): the faint sport
 * line-art, the breadcrumb and the yellow accent on the start side (kept clear of the header
 * disc from 75rem), a `topEnd` slot on the end side, the page's rows, and the facts strip. */
export function HeroBand({
  sport,
  labelledBy,
  crumbs,
  accent,
  accentTone = "yellow",
  art: ownArt,
  topEnd,
  facts,
  children,
}: Props) {
  const art = SPORT_ART[sport];
  return (
    <section className={styles.band} aria-labelledby={labelledBy}>
      <div className={styles.stage}>
        {ownArt ? (
          <div className={styles["own-art"]} aria-hidden="true">
            <div className={styles["own-art-box"]}>{ownArt}</div>
          </div>
        ) : (
          art && (
            <div className={styles.art} aria-hidden="true">
              <div className={styles.landscape}>{art.landscape}</div>
              <div className={styles.portrait}>{art.portrait}</div>
            </div>
          )
        )}

        <PageColumn className={styles.main}>
          <div className={styles.top}>
            <div className={styles["top-start"]}>
              <nav aria-label="נתיב ניווט" className={styles.crumbs}>
                <ol>
                  {crumbs.map((item) => (
                    <li
                      key={item.key}
                      className={item.phoneHidden ? styles["phone-hidden"] : undefined}
                    >
                      <MaybeLink href={item.href} className={styles["crumb-link"]}>
                        {item.label}
                      </MaybeLink>
                    </li>
                  ))}
                </ol>
              </nav>
              {accent ? (
                <p
                  className={`${styles.accent} ${accentTone === "white" ? styles["accent-white"] : ""}`}
                >
                  {accent}
                </p>
              ) : null}
            </div>
            {topEnd ? <div className={styles["top-end"]}>{topEnd}</div> : null}
          </div>
          {children}
        </PageColumn>
      </div>

      {facts ? (
        <div className={styles.facts}>
          <PageColumn className={styles["facts-column"]}>{facts}</PageColumn>
        </div>
      ) : null}
    </section>
  );
}
