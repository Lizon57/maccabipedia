import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { type LegendGroup, LegendPanel, LegendTitle } from "./legend";
import styles from "./section-card.module.css";
import { SectionFold } from "./section-fold";

type Props = {
  /** The heading's id; the section is labelled by it. */
  id: string;
  title: ReactNode;
  /** The heading's level, for a section inside another. Not with `fold`. */
  level?: 2 | 3;
  /** The content stands in a white card under the bar (the game's timeline, period strip and
   * coaches), `flush` with no padding, for rows that reach its edges; without it the content is
   * directly on the page. */
  card?: boolean | "flush";
  /** The whole heading becomes a button that closes and opens the content. `count` is shown
   * beside the title while it is closed (null: none). Without it the markup is as it always was. */
  fold?: { count: string | null };
  /** What stands at the end of the title's bar, outside the `<h2>` (the song's chords switch, the
   * tile rows' arrows). Not with `fold`. */
  action?: ReactNode;
  /** A few quiet words at the end of the bar, in the action's place: how many, which season.
   * Not with `fold`, which has its own `count`. */
  note?: string;
  /** What the section's signs and colours mean: the title becomes the button that opens it (T46).
   * With no groups the title is plain. */
  legend?: LegendGroup[];
  children: ReactNode;
};

/** A titled content section: its heading on a brand bar and its content, directly on the page or in
 * a white card under the bar. */
export function SectionCard({
  id,
  title,
  level = 2,
  card = false,
  fold,
  action,
  note,
  legend = [],
  children,
}: Props) {
  const explained = legend.length > 0;
  const panel = explained ? <LegendPanel id={id} title={title} groups={legend} /> : null;
  const heading = explained ? <LegendTitle id={id} title={title} /> : title;
  const Heading = `h${level}` as const;
  const end = note === undefined ? action : <span className={styles.note}>{note}</span>;
  const content = card ? (
    <div className={cx(styles.panel, card === "flush" && styles.flush)}>{children}</div>
  ) : (
    children
  );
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
  if (end !== undefined && end !== null) {
    return (
      <section className={styles.section} aria-labelledby={id}>
        <div className={styles["bar-row"]}>
          <Heading id={id} className={styles["bar-title"]}>
            {heading}
          </Heading>
          {end}
        </div>
        {panel}
        {content}
      </section>
    );
  }
  return (
    <section className={styles.section} aria-labelledby={id}>
      <Heading id={id} className={styles.title}>
        {heading}
      </Heading>
      {panel}
      {content}
    </section>
  );
}
