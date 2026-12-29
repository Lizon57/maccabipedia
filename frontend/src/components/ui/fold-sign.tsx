import { cx } from "@/lib/cx";
import styles from "./fold-sign.module.css";

/** The plus (closed) or minus (open) of what folds: the upright stroke shrinks away when open. Silent;
 * it stands straight in the button that folds. */
export function FoldSign({ open }: { open: boolean }) {
  return (
    <svg
      className={cx(styles.sign, open && styles.open)}
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5 12h14" />
      <path className={styles.upright} d="M12 5v14" />
    </svg>
  );
}
