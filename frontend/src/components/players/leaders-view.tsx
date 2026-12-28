import { CupDefs } from "@/components/ui/cup";
import { LeaderTabs } from "@/components/ui/leaders/leader-tabs";
import { TitledPlayers } from "@/components/ui/titled-players/titled-players";
import type { Sport } from "@/lib/api/types";
import { PLAYERS_TAB_LABEL } from "@/lib/labels";
import type { PlayersContentModel } from "@/lib/players/model";
import styles from "./leaders-view.module.css";
import { PlayersWait } from "./wait";

/** "שיאנים": the most titled players, then the all-time lists in the block of the season and the
 * opponent page. A branch is another page here, so its block starts afresh (`key`). */
export function LeadersView({
  sport,
  content,
}: {
  sport: Sport;
  content: Extract<PlayersContentModel, { tab: "leaders" }>;
}) {
  const { titled, cups, leaders } = content;
  return (
    <PlayersWait>
      <section aria-labelledby="leaders-heading">
        <h2 id="leaders-heading" className="sr-only">
          {PLAYERS_TAB_LABEL.leaders}
        </h2>
        {titled !== null && (
          <div className={styles.titled}>
            <CupDefs kinds={cups} />
            <TitledPlayers model={titled} level={3} />
          </div>
        )}
        <LeaderTabs key={sport} model={leaders} />
      </section>
    </PlayersWait>
  );
}
