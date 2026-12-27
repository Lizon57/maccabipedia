import type { ReactNode } from "react";
import { type LegendGroup, LegendPanel, LegendTitle } from "./legend";
import styles from "./section-card.module.css";
import { SectionFold } from "./section-fold";

type Props = {
  /** The heading's id; the section is labelled by it. */
  id: string;
  title: ReactNode;
  /** The content stands in a white card under the bar (the game's timeline, period strip and
   * coaches); without it the content is directly on the page. */
  card?: boolean;
  /** The whole heading becomes a button that closes and opens the content. `count` is shown
   * beside the title while it is closed (null: none). Without it the markup is as it always was. */
  fold?: { count: string | null };
  /** What stands at the end of the title's bar, outside the `<h2>` (the song's chords switch, the
   * tile rows' arrows). Not with `fold`. */
  action?: ReactNode;
  /** What the section's signs and colours mean: the title becomes the button that opens it (T46).
   * With no groups the title is plain. */
  legend?: LegendGroup[];
  children: ReactNode;
};

/** A titled content section: an `<h2>` on a brand bar and its content, directly on the page or in
 * a white card under the bar. */
export function SectionCard({
  id,
  title,
  card = false,
  fold,
  action,
  legend = [],
  children,
}: Props) {
  const explained = legend.length > 0;
  const panel = explained ? <LegendPanel id={id} title={title} groups={legend} /> : null;
  const heading = explained ? <LegendTitle id={id} title={title} /> : title;
  const content = card ? <div className={styles.panel}>{children}</div> : children;
  if (fold !== undefined) {
    return (
      <SectionFold
        id={id}
        title={heading}
        legend={panel}
        count={fold.count}
        sectionClass={styles.section}
        titleClass={styles.title}
      >
        {content}
      </SectionFold>
    );
  }
  if (action !== undefined && action !== null) {
    return (
      <section className={styles.section} aria-labelledby={id}>
        <div className={styles["bar-row"]}>
          <h2 id={id} className={styles["bar-title"]}>
            {heading}
          </h2>
          {action}
        </div>
        {panel}
        {content}
      </section>
    );
  }
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className={styles.title}>
        {heading}
      </h2>
      {panel}
      {content}
    </section>
  );
}
