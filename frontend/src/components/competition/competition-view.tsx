import type { GameColumn } from "@/components/ui/games-list/games-list";
import { LeadersBlock } from "@/components/ui/record-page/leaders-block";
import { MemoryGames } from "@/components/ui/record-page/memory-games";
import { RecordGames } from "@/components/ui/record-page/record-games";
import { RecordScope } from "@/components/ui/record-page/record-scope";
import { RecordPair, RecordSections } from "@/components/ui/record-page/record-sections";
import { RecordTable } from "@/components/ui/record-page/record-table";
import { RecordTop } from "@/components/ui/record-page/record-top";
import type { CompetitionModel } from "@/lib/competition/model";
import { COMPETITION_IDS } from "@/lib/competition/section-ids";
import { CompetitionToc } from "./competition-toc";
import { SeasonsSection } from "./seasons-section";

const COLUMNS: GameColumn[] = ["stage", "opponent-link", "place", "season"];

/** The competition page (T134): the hero, the competition season by season, the leaders, the
 * balance table beside the games to remember, and every game. With 5 games or fewer there are no
 * leaders, memory games or contents list; with one, no balance table either. */
export function CompetitionView({ model }: { model: CompetitionModel }) {
  const sections = (
    <RecordSections>
      <SeasonsSection model={model.seasons} />
      {model.full && <LeadersBlock />}
      {model.balance && (
        <RecordPair>
          <RecordTable />
          {model.full && <MemoryGames />}
        </RecordPair>
      )}
      <RecordGames columns={COLUMNS} />
    </RecordSections>
  );
  return (
    <RecordScope page={model.record} view={model.view} visitKey="competition-rows">
      <RecordTop model={model} titleId="competition-title" pin={false} />
      {model.full ? (
        <CompetitionToc seasonsId={COMPETITION_IDS.seasons}>{sections}</CompetitionToc>
      ) : (
        sections
      )}
    </RecordScope>
  );
}
