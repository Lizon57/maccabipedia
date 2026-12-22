import type { ReactNode } from "react";
import styles from "./section-card.module.css";

type Props = {
  /** The heading's id; the section is labelled by it. */
  id: string;
  title: ReactNode;
  /** Default: a white card on the page. `bare`: the heading and content directly on the page. */
  bare?: boolean;
  /** The heading is a brand bar with an accent edge at its start, the content directly on the page
   * (the season's games). */
  bar?: boolean;
  children: ReactNode;
};

/** A titled content section: an `<h2>` and its content, as a white card (the boxscore's
 * "מהלך המשחק"), bare on the page background (its "הרכבים"), or bare under a title bar. */
export function SectionCard({ id, title, bare = false, bar = false, children }: Props) {
  return (
    <section
      className={bare || bar ? styles.section : `${styles.section} ${styles.card}`}
      aria-labelledby={id}
    >
      <h2 id={id} className={bar ? `${styles.title} ${styles.bar}` : styles.title}>
        {title}
      </h2>
      {children}
    </section>
  );
}
