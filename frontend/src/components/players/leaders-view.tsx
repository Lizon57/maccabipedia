import { CupDefs } from "@/components/ui/cup";
import { DropAddress } from "@/components/ui/drop-pick";
import { DropRow } from "@/components/ui/drop-row";
import { LeaderTabs } from "@/components/ui/leaders/leader-tabs";
import { SiteLink } from "@/components/ui/links/site-link";
import { TitledPlayers } from "@/components/ui/titled-players/titled-players";
import type { Sport } from "@/lib/api/types";
import { FILTER_CLEAR, PLAYERS_TAB_LABEL } from "@/lib/labels";
import type { PlayersContentModel } from "@/lib/players/model";
import styles from "./leaders-view.module.css";
import { PlayersWait } from "./wait";

/** "שיאנים": the filters, the most titled players, then the all-time lists in the block of the
 * season and the opponent page. A branch is another page here, so its block starts afresh (`key`);
 * a filter keeps the open tab. */
export function LeadersView({
  sport,
  content,
}: {
  sport: Sport;
  content: Extract<PlayersContentModel, { tab: "leaders" }>;
}) {
  const { drops, clearHref, note, titled, cups, leaders, per } = content;
  const filtered = clearHref !== null;
  return (
    <DropAddress>
      <section id="results" aria-labelledby="leaders-heading">
        <h2 id="leaders-heading" className="sr-only">
          {PLAYERS_TAB_LABEL.leaders}
        </h2>
        <div className={styles.filters}>
          <div className={styles.row}>
            <DropRow drops={drops} />
            {clearHref !== null && (
              <SiteLink href={clearHref} scroll={false} className={styles.clear}>
                {FILTER_CLEAR}
              </SiteLink>
            )}
          </div>
          {note !== null && <p className={styles.note}>{note}</p>}
        </div>
        {titled !== null && (
          <div className={styles.titled}>
            <CupDefs kinds={cups} />
            <TitledPlayers model={titled} level={3} />
          </div>
        )}
        <LeaderTabs
          key={sport}
          model={leaders}
          aside={<DropRow drops={[per]} />}
          // the lists alone wait for a filter: the drop-downs keep the focus
          frame={(panel) => <PlayersWait filtered={filtered}>{panel}</PlayersWait>}
        />
      </section>
    </DropAddress>
  );
}
