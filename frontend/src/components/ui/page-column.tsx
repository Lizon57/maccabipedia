import type { ReactNode } from "react";
import styles from "./page-column.module.css";

type Props = {
  /** Add the top padding that keeps the first line clear of the header disc. */
  clearDisc?: boolean;
  children: ReactNode;
  className?: string;
};

/** The 1200px content column. Pages are full-bleed (layout's main has no column), so every
 * page, or every part of one, wraps its content in this. */
export function PageColumn({ clearDisc = false, children, className }: Props) {
  const classes = [styles.column, clearDisc ? styles["clear-disc"] : "", className]
    .filter(Boolean)
    .join(" ");
  return <div className={classes}>{children}</div>;
}
