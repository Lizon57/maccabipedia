import type { ReactNode } from "react";
import type { Sport } from "@/lib/api/types";
import styles from "./hero-band.module.css";
import { SPORT_ART } from "./hero-sport-art";
import { MaybeLink } from "./maybe-link";
import { PageColumn } from "./page-column";

export type CrumbItem = {
  key: string;
  label: string;
  /** null: the page is not built yet (muted text with a screen-reader "(בקרוב)"). */
  href: string | null;
  /** Hidden below 48rem (the accent line already says it). */
  phoneHidden?: boolean;
};

type Props = {
  sport: Sport;
  /** The id of the hero's `<h1>` (in `children`); the section is labelled by it. */
  labelledBy: string;
  crumbs: CrumbItem[];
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
  topEnd,
  facts,
  children,
}: Props) {
  const art = SPORT_ART[sport];
  return (
    <section className={styles.band} aria-labelledby={labelledBy}>
      <div className={styles.stage}>
        {art && (
          <div className={styles.art} aria-hidden="true">
            <div className={styles.landscape}>{art.landscape}</div>
            <div className={styles.portrait}>{art.portrait}</div>
          </div>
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
              <p
                className={`${styles.accent} ${accentTone === "white" ? styles["accent-white"] : ""}`}
              >
                {accent}
              </p>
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
