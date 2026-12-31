import type { ReactNode } from "react";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import styles from "./record-page.module.css";

/** The sections of a page of one thing's games, one under the other. */
export function RecordSections({ children }: { children: ReactNode }) {
  return (
    <PageColumn>
      <PageSections className={styles.stack}>{children}</PageSections>
    </PageColumn>
  );
}

/** The balance table beside the games to remember (from 48rem), under it on phones. */
export function RecordPair({ children }: { children: ReactNode }) {
  return <div className={styles.pair}>{children}</div>;
}
