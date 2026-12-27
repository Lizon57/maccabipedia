import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import styles from "./page-sections.module.css";

/** The sections of a page, one under the other with one gap between them. It goes inside
 * `PageColumn`; a page whose first section needs another distance from the hero sets
 * `--sections-start` on it (by a class of its own). */
export function PageSections({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx(styles.sections, className)}>{children}</div>;
}
