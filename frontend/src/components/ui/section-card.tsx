import type { ReactNode } from "react";
import styles from "./section-card.module.css";

type Props = {
  /** The heading's id; the section is labelled by it. */
  id: string;
  title: ReactNode;
  /** Default: a white card on the page. `bare`: the heading and content directly on the page. */
  bare?: boolean;
  children: ReactNode;
};

/** A titled content section: an `<h2>` and its content, as a white card (the boxscore's
 * "מהלך המשחק") or bare on the page background (its "הרכבים"). */
export function SectionCard({ id, title, bare = false, children }: Props) {
  return (
    <section
      className={bare ? styles.section : `${styles.section} ${styles.card}`}
      aria-labelledby={id}
    >
      <h2 id={id} className={styles.title}>
        {title}
      </h2>
      {children}
    </section>
  );
}
