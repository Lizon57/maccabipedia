import { cx } from "@/lib/cx";
import styles from "./result-bar.module.css";

export type ResultKind = "win" | "draw" | "loss";

/** Wins, draws and losses as one bar, each part as wide as its games (`grow`; leave a result with none
 * out), games with no known result as its empty track. Silent: the words and numbers stand beside it.
 * `--result-bar-size` is its height. */
export function ResultBar({
  parts,
  unknown,
}: {
  parts: readonly { key: ResultKind; grow: number }[];
  unknown: number;
}) {
  return (
    <div className={styles.bar} aria-hidden="true">
      {parts.map((part) => (
        <span
          key={part.key}
          className={cx(styles.part, styles[part.key])}
          style={{ flexGrow: part.grow }}
        />
      ))}
      {unknown > 0 && (
        <span className={cx(styles.part, styles.unknown)} style={{ flexGrow: unknown }} />
      )}
    </div>
  );
}

/** The colour of a result in the bar, or of its empty track, before its word. */
export function ResultSwatch({ kind }: { kind: ResultKind | "unknown" }) {
  return <span className={cx(styles.swatch, styles[kind])} aria-hidden="true" />;
}
