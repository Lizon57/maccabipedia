import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import styles from "./count-box.module.css";

type Props = {
  count: number | string;
  word: string;
  /** For the page's own custom properties (`--count-box-padding`, `--count-box-min-inline-size`). */
  className?: string;
};

/** The yellow count box of a hero: the number large, its word under it. */
export function CountBox({ count, word, className }: Props) {
  return (
    <p className={cx(styles.box, className)}>
      <span className={styles.number}>
        {typeof count === "number" ? formatNumber(count) : count}
      </span>{" "}
      <span className={styles.word}>{word}</span>
    </p>
  );
}
