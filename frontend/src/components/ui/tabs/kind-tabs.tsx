import type { ReactNode } from "react";
import { KindIcon } from "@/components/ui/kind-icon";
import { Tabs } from "@/components/ui/tabs/tabs";
import type { TabKind } from "@/lib/kinds";
import styles from "./kind-tabs.module.css";

export type KindTabItem = {
  kind: TabKind;
  /** The panel's id, and so its `#` address. */
  id: string;
  /** The kind's word: the tab's and the panel's name. */
  label: string;
  content: ReactNode;
};

/** A tab per kind of competition, an icon and a word each, the one
 * tab list of the season's games, "שיאנים" and the season numbers. With scripts off the tab list
 * is hidden and every panel shows, so each opens with its kind's name. */
export function KindTabs({
  label,
  tabs,
  first,
  aside,
}: {
  label: string;
  tabs: KindTabItem[];
  /** The tab that opens on a first visit; the first when left out. */
  first?: number;
  /** As `Tabs`'. */
  aside?: ReactNode;
}) {
  return (
    <Tabs
      label={label}
      first={first}
      aside={aside}
      tabs={tabs.map(({ kind, id, label: word, content }) => ({
        key: kind,
        id,
        label: (
          <>
            <KindIcon kind={kind} />
            <span>{word}</span>
          </>
        ),
        name: word,
        content: (
          <>
            <p className={styles["kind-name"]}>{word}</p>
            {content}
          </>
        ),
      }))}
    />
  );
}
