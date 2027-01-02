import type { ReactNode } from "react";
import { SideScroll } from "@/components/ui/table/side-scroll";
import { KindTabs } from "@/components/ui/tabs/kind-tabs";
import { cx } from "@/lib/cx";
import { LEADERS_CARDS_LABEL, LEADERS_TABS_LABEL } from "@/lib/labels";
import type { LeaderKindModel, LeadersModel } from "@/lib/leaders";
import { LeaderCard } from "./leader-card";
import styles from "./leader-tabs.module.css";

/** One kind's cards (a swipe row on a phone, columns from 48rem) and, under them, the note naming
 * the lists nobody recorded in it. */
function Panel({ kind, narrow }: { kind: LeaderKindModel; narrow: boolean }) {
  return (
    <div
      className={styles.block}
      data-narrow={narrow ? "" : undefined}
      // averages have no appearances card: three of them share the row
      data-three={kind.least !== undefined && kind.cards.length === 3 ? "" : undefined}
    >
      {kind.cards.length > 0 && (
        <SideScroll className={styles.scroll} label={LEADERS_CARDS_LABEL}>
          <ul className={styles.track}>
            {kind.cards.map((card) => (
              <li key={card.id} className={styles.item}>
                <LeaderCard card={card} />
              </li>
            ))}
          </ul>
        </SideScroll>
      )}
      {kind.least !== undefined && <p className={styles.note}>{kind.least}</p>}
      {kind.star !== undefined && <p className={cx(styles.note, styles.star)}>{kind.star}</p>}
      {kind.missing !== null && <p className={styles.note}>{kind.missing}</p>}
      {kind.notEnough !== null && <p className={styles.note}>{kind.notEnough}</p>}
    </div>
  );
}

/** The leaders of a page: a tab per kind of competition, each with its cards. With one kind to
 * show there is no tab list. The one block of the season, the opponent page and the players portal. */
export function LeaderTabs({
  model,
  aside,
  frame = (panel) => panel,
}: {
  model: LeadersModel;
  /** What stands beside the tabs, under them on a phone (the players portal's total or average). */
  aside?: ReactNode;
  /** What stands round one kind's cards (the players portal's wait for a filter). */
  frame?: (panel: ReactNode) => ReactNode;
}) {
  const [only] = model.kinds;
  if (model.none !== null) {
    return (
      <div className={styles.block}>
        <p className={styles.note}>{model.none}</p>
      </div>
    );
  }
  if (!model.tabs && only !== undefined) {
    const panel = frame(<Panel kind={only} narrow={model.narrow} />);
    if (aside === undefined) return panel;
    return (
      <div className={styles.block}>
        {aside}
        {panel}
      </div>
    );
  }
  return (
    <KindTabs
      label={LEADERS_TABS_LABEL}
      first={model.first > 0 ? model.first : undefined}
      aside={aside}
      tabs={model.kinds.map((kind) => ({
        kind: kind.kind,
        id: kind.panelId,
        label: kind.label,
        content: frame(<Panel kind={kind} narrow={model.narrow} />),
      }))}
    />
  );
}
