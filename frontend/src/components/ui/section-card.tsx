import type { ReactNode } from "react";
import styles from "./section-card.module.css";
import { SectionFold } from "./section-fold";

type Props = {
  /** The heading's id; the section is labelled by it. */
  id: string;
  title: ReactNode;
  /** Default: a white card on the page. `bare`: the heading and content directly on the page. */
  bare?: boolean;
  /** The heading is a brand bar with an accent edge at its start, the content directly on the page
   * (the season's games and squad). */
  bar?: boolean;
  /** The whole heading becomes a button that closes and opens the content. `count` is shown
   * beside the title while it is closed (null: none). Without it the markup is as it always was. */
  fold?: { count: string | null };
  /** A control at the end of the title bar (the song's chords switch), outside the `<h2>`. Only
   * with `bar`, and not with `fold`. */
  action?: ReactNode;
  children: ReactNode;
};

/** A titled content section: an `<h2>` and its content, as a white card (the boxscore's
 * "מהלך המשחק"), bare on the page background (its "הרכבים"), or bare under a title bar. */
export function SectionCard({
  id,
  title,
  bare = false,
  bar = false,
  fold,
  action,
  children,
}: Props) {
  const sectionClass = bare || bar ? styles.section : `${styles.section} ${styles.card}`;
  const titleClass = bar ? `${styles.title} ${styles.bar}` : styles.title;
  if (fold !== undefined) {
    return (
      <SectionFold
        id={id}
        title={title}
        count={fold.count}
        sectionClass={sectionClass}
        titleClass={titleClass}
      >
        {children}
      </SectionFold>
    );
  }
  if (action !== undefined && action !== null && bar) {
    return (
      <section className={sectionClass} aria-labelledby={id}>
        <div className={styles["bar-row"]}>
          <h2 id={id} className={styles["bar-title"]}>
            {title}
          </h2>
          {action}
        </div>
        {children}
      </section>
    );
  }
  return (
    <section className={sectionClass} aria-labelledby={id}>
      <h2 id={id} className={titleClass}>
        {title}
      </h2>
      {children}
    </section>
  );
}
