import { cx } from "@/lib/cx";
import type { Words } from "@/lib/season/squad";
import styles from "./words.module.css";

/** A text with a phone form. The short form is hidden from screen readers and the full one is
 * read in its place ("מש׳" is heard as "משחקים"); same words in both: one plain span. */
export function WordsText({ words }: { words: Words }) {
  if (words.full === words.short) return <span>{words.full}</span>;
  return (
    <>
      <span className={styles.full}>{words.full}</span>
      <span className={styles.short} aria-hidden="true">
        {words.short}
      </span>
      <span className={cx("sr-only", styles["short-sr"])}>{words.full}</span>
    </>
  );
}
