import type { ReactNode } from "react";
import { UNKNOWN } from "@/lib/labels";
import styles from "./value-or-unknown.module.css";

type Props = { value: ReactNode | null };

/** The value, or "לא ידוע" in the muted style (`--unknown-color`, set by the caller for its
 * background). A value of 0 is a real value and is shown. */
export function ValueOrUnknown({ value }: Props) {
  if (value === null || value === undefined || value === "") {
    return <span className={styles.unknown}>{UNKNOWN}</span>;
  }
  return <>{value}</>;
}
