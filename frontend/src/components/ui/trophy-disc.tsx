import { cx } from "@/lib/cx";
import styles from "./trophy-disc.module.css";
import { TrophyIcon } from "./trophy-icon";

/** The yellow trophy disc, decorative: the words next to it say what it means. A page sets its
 * size with `--trophy-disc-size`, `--trophy-disc-cup`, `--trophy-disc-margin-block-start` and
 * `--trophy-disc-margin-inline-end` on `className`. */
export function TrophyDisc({ className }: { className?: string }) {
  return (
    <span className={cx(styles.disc, className)} aria-hidden="true">
      <TrophyIcon />
    </span>
  );
}
