import type { ReactNode } from "react";
import { type LegendGroup, LegendPanel, LegendTitle } from "./legend";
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
  /** What stands at the end of the title's row, outside the `<h2>` (the song's chords switch, the
   * colours of a game's teams). Not with `fold`. */
  action?: ReactNode;
  /** What the section's signs and colours mean: the title becomes the button that opens it (T46).
   * With no groups the title is plain. */
  legend?: LegendGroup[];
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
  legend = [],
  children,
}: Props) {
  const sectionClass = bare || bar ? styles.section : `${styles.section} ${styles.card}`;
  const titleClass = bar ? `${styles.title} ${styles.bar}` : styles.title;
  const explained = legend.length > 0;
  const panel = explained ? <LegendPanel id={id} title={title} groups={legend} /> : null;
  const heading = explained ? <LegendTitle id={id} title={title} /> : title;
  if (fold !== undefined) {
    return (
      <SectionFold
        id={id}
        title={heading}
        legend={panel}
        count={fold.count}
        sectionClass={sectionClass}
        titleClass={titleClass}
      >
        {children}
      </SectionFold>
    );
  }
  if (action !== undefined && action !== null) {
    return (
      <section className={sectionClass} aria-labelledby={id}>
        <div className={bar ? styles["bar-row"] : styles["title-row"]}>
          <h2 id={id} className={bar ? styles["bar-title"] : styles.title}>
            {heading}
          </h2>
          {action}
        </div>
        {panel}
        {children}
      </section>
    );
  }
  return (
    <section className={sectionClass} aria-labelledby={id}>
      <h2 id={id} className={titleClass}>
        {heading}
      </h2>
      {panel}
      {children}
    </section>
  );
}
