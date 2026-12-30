import { CollectTiles } from "@/components/ui/collect/collect-tiles";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import type { OpponentModel } from "@/lib/opponent/model";
import { COLLECT_HEADING } from "@/lib/opponent/section-ids";
import { GamesTable } from "./games-table";
import { LeadersBlock } from "./leaders-block";
import { MemoryGames } from "./memory-games";
import { OpponentHero } from "./opponent-hero";
import { OpponentScope } from "./opponent-scope";
import { OpponentToc } from "./opponent-toc";
import styles from "./opponent-view.module.css";
import { RecordTable } from "./record-table";

/** The opponent page: the hero, the collectible tiles, the balance table beside the games to
 * remember, and every game, with a table of contents round them. The parts that follow the chosen name and rows share one scope. */
export function OpponentView({ model }: { model: OpponentModel }) {
  return (
    <OpponentScope model={model}>
      <OpponentHero model={model} />
      <OpponentToc>
        <PageColumn>
          <PageSections className={styles.stack}>
            <CollectTiles id={COLLECT_HEADING} items={model.collect} totalInBar />
            <LeadersBlock />
            <div className={styles.pair}>
              <RecordTable />
              <MemoryGames />
            </div>
            <GamesTable />
          </PageSections>
        </PageColumn>
      </OpponentToc>
    </OpponentScope>
  );
}
