import { KindIcon } from "@/components/ui/kind-icon";
import { SideScroll } from "@/components/ui/side-scroll";
import { Tabs } from "@/components/ui/tabs";
import { LEADERS_CARDS_LABEL, LEADERS_TABS_LABEL } from "@/lib/labels";
import type { LeaderKindModel, LeadersModel } from "@/lib/leaders";
import { LeaderCard } from "./leader-card";
import styles from "./leader-tabs.module.css";

/** One kind's cards (a swipe row on a phone, columns from 48rem) and, under them, the note naming
 * the lists nobody recorded in it. */
function Panel({
  kind,
  narrow,
  named,
}: {
  kind: LeaderKindModel;
  narrow: boolean;
  /** Show the kind's name when scripts are off (a tab list has hidden it). */
  named: boolean;
}) {
  return (
    <div className={styles.block} data-narrow={narrow ? "" : undefined}>
      {named && <p className={styles["kind-name"]}>{kind.label}</p>}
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
      {kind.missing !== null && <p className={styles.note}>{kind.missing}</p>}
      {kind.notEnough !== null && <p className={styles.note}>{kind.notEnough}</p>}
    </div>
  );
}

/** The leaders of a page: a tab per kind of competition, each with its cards. With one kind to
 * show there is no tab list. The shared block of the season and the opponent page. */
export function LeaderTabs({ model }: { model: LeadersModel }) {
  const [only] = model.kinds;
  if (!model.tabs && only !== undefined)
    return <Panel kind={only} narrow={model.narrow} named={false} />;
  return (
    <Tabs
      label={LEADERS_TABS_LABEL}
      look="bar"
      tabs={model.kinds.map((kind) => ({
        key: kind.kind,
        id: kind.panelId,
        label: (
          <>
            <KindIcon kind={kind.kind} />
            <span>{kind.label}</span>
          </>
        ),
        name: kind.label,
        content: <Panel kind={kind} narrow={model.narrow} named />,
      }))}
    />
  );
}
