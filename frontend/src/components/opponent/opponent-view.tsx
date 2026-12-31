import { CollectTiles } from "@/components/ui/collect/collect-tiles";
import type { GameColumn } from "@/components/ui/games-list/games-list";
import { LeadersBlock } from "@/components/ui/record-page/leaders-block";
import { MemoryGames } from "@/components/ui/record-page/memory-games";
import { RecordGames } from "@/components/ui/record-page/record-games";
import { RecordPair, RecordSections } from "@/components/ui/record-page/record-sections";
import { RecordTable } from "@/components/ui/record-page/record-table";
import type { OpponentModel } from "@/lib/opponent/model";
import { COLLECT_HEADING } from "@/lib/opponent/section-ids";
import { OpponentHero } from "./opponent-hero";
import { OpponentScope } from "./opponent-scope";
import { OpponentToc } from "./opponent-toc";

const COLUMNS: GameColumn[] = ["competition", "stage", "place", "venue", "season"];
/** A club of several names also says under which each game was played. */
const COLUMNS_WITH_NAMES: GameColumn[] = [
  "competition",
  "stage",
  "place",
  "venue",
  "opponent",
  "season",
];

/** The opponent page: the hero, the collectible tiles, the balance table beside the games to
 * remember, and every game, with a table of contents round them. The parts that follow the chosen name and rows share one scope. */
export function OpponentView({ model }: { model: OpponentModel }) {
  return (
    <OpponentScope model={model}>
      <OpponentHero model={model} />
      <OpponentToc>
        <RecordSections>
          <CollectTiles id={COLLECT_HEADING} items={model.collect} totalInBar />
          <LeadersBlock />
          <RecordPair>
            <RecordTable />
            <MemoryGames />
          </RecordPair>
          <RecordGames columns={model.hasNames ? COLUMNS_WITH_NAMES : COLUMNS} />
        </RecordSections>
      </OpponentToc>
    </OpponentScope>
  );
}
