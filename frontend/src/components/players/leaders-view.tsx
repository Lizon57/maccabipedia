import { CupDefs } from "@/components/ui/cup";
import { TitledPlayers } from "@/components/ui/titled-players/titled-players";
import type { PlayerLeaders, PlayerTitles } from "@/lib/api/types";
import { PLAYERS_LEADERS_NOTE, PLAYERS_TAB_LABEL } from "@/lib/labels";
import { playerLeadersModel } from "@/lib/players/leaders";
import { titledModel } from "@/lib/titled-players";
import { KindCard } from "./kind-card";
import styles from "./leaders-view.module.css";
import { PlayersWait } from "./wait";

/** "שיאנים": the most titled players, then the all-time lists, each with its own kind of
 * competition. The footnote is under them in the page and shows only while a "*" is on screen (the CSS). */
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
        <div className={styles.cards}>
          {playerLeadersModel(leaders).map((card) => (
            <KindCard key={card.id} model={card} />
          ))}
        </div>
        <p className={styles.note}>{PLAYERS_LEADERS_NOTE}</p>
      </section>
    </PlayersWait>
  );
}
