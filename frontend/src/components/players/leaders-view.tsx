import { CupDefs } from "@/components/ui/cup";
import { LeaderTabs } from "@/components/ui/leaders/leader-tabs";
import { TitledPlayers } from "@/components/ui/titled-players/titled-players";
import type { PlayerLeaders, PlayerTitles } from "@/lib/api/types";
import { PLAYERS_TAB_LABEL } from "@/lib/labels";
import { playerLeadersModel } from "@/lib/players/leaders";
import { titledModel } from "@/lib/titled-players";
import styles from "./leaders-view.module.css";
import { PlayersWait } from "./wait";

/** "שיאנים": the most titled players, then the all-time lists in the block of the season and the
 * opponent page. A branch is another page here, so its block starts afresh (`key`). */
export function LeadersView({ leaders, titles }: { leaders: PlayerLeaders; titles: PlayerTitles }) {
  const titled = titledModel(titles);
  return (
    <PlayersWait>
      <section aria-labelledby="leaders-heading">
        <h2 id="leaders-heading" className="sr-only">
          {PLAYERS_TAB_LABEL.leaders}
        </h2>
        {titled !== null && (
          <div className={styles.titled}>
            <CupDefs kinds={titles.cups} />
            <TitledPlayers model={titled} level={3} />
          </div>
        )}
        <LeaderTabs key={leaders.sport} model={playerLeadersModel(leaders)} />
      </section>
    </PlayersWait>
  );
}
