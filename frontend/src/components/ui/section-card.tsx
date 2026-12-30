import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { type LegendGroup, LegendPanel, LegendTitle } from "./legend";
import styles from "./section-card.module.css";
import { SectionFold } from "./section-fold";

/** Where a section folds: everywhere, on phones only, nowhere. */
export type SectionFolds = boolean | "phone";

type Props = {
  /** The heading's id; the section is labelled by it. */
  id: string;
  title: ReactNode;
  /** The heading's level, for a section inside another. A folding one is always 2. */
  level?: 2 | 3;
  /** The content stands in a white card under the bar (the game's timeline, period strip and
   * coaches), `flush` with no padding, for rows that reach its edges; without it the content is
   * directly on the page. */
  card?: boolean | "flush";
  /** The bar closes and opens the content (T117): always, unless the page says otherwise. `"phone"`:
   * under 48rem only, for a section that has another beside it from there. `false`: the page's one main
   * list. */
  fold?: SectionFolds;
  /** Shown beside the title while the section is closed: how many are inside. */
  count?: string | null;
  /** What stands at the end of the title's bar, outside the `<h2>` (the song's chords switch, the
   * tile rows' arrows). Gone while the section is closed. */
  action?: ReactNode;
  /** A few quiet words at the end of the bar, in the action's place: how many, which season. */
  note?: string;
  /** What the section's signs and colours mean: the title becomes the button that opens it (T46).
   * With no groups the title is plain. */
  legend?: LegendGroup[];
  children: ReactNode;
};

/** A titled content section: its heading on a brand bar that folds it, and its content, directly on the
 * page or in a white card under the bar. */
export function SectionCard({
  id,
  title,
  level = 2,
  card = false,
  fold = true,
  count = null,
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
  if (fold !== false) {
    return (
      <SectionFold
        id={id}
        title={heading}
        legend={panel}
        count={count}
        end={
          note === undefined && action !== undefined && action !== null ? (
            <div className={styles.action} data-own-press="">
              {action}
            </div>
          ) : (
            end
          )
        }
        onPhone={fold === "phone"}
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
