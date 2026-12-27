import { CollectTiles } from "@/components/ui/collect/collect-tiles";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import type { OpponentModel } from "@/lib/opponent/model";
import { GamesTable } from "./games-table";
import { LeadersBlock } from "./leaders-block";
import { MemoryGames } from "./memory-games";
import { OpponentHero } from "./opponent-hero";
import { OpponentScope } from "./opponent-scope";
import styles from "./opponent-view.module.css";
import { RecordTable } from "./record-table";

/** The opponent page: the hero, the collectible tiles, the balance table beside the games to
 * remember, and every game. The parts that follow the chosen name and rows share one scope. */
export function OpponentView({ model }: { model: OpponentModel }) {
  return (
    <OpponentScope model={model}>
      <OpponentHero model={model} />
      <PageColumn>
        <PageSections className={styles.stack}>
          <CollectTiles id="opponent-collect" items={model.collect} />
          <LeadersBlock />
          <div className={styles.pair}>
            <RecordTable />
            <MemoryGames />
          </div>
          <GamesTable />
        </PageSections>
      </PageColumn>
    </OpponentScope>
  );
}
