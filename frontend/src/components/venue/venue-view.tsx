import type { GameColumn } from "@/components/ui/games-list/games-list";
import { LeadersBlock } from "@/components/ui/record-page/leaders-block";
import { MemoryGames } from "@/components/ui/record-page/memory-games";
import { RecordGames } from "@/components/ui/record-page/record-games";
import { RecordScope } from "@/components/ui/record-page/record-scope";
import { RecordPair, RecordSections } from "@/components/ui/record-page/record-sections";
import { RecordTable } from "@/components/ui/record-page/record-table";
import { RecordTop } from "@/components/ui/record-page/record-top";
import type { VenueModel } from "@/lib/venue/model";
import { VenueToc } from "./venue-toc";

const COLUMNS: GameColumn[] = ["competition", "stage", "opponent-link", "place", "season"];

/** The venue page (T148): the hero, the leaders, the balance table beside the games to remember,
 * and every game. A place of 5 games or fewer has no leaders or memory games (the API's limit);
 * a place of one game has only its list. */
export function VenueView({ model }: { model: VenueModel }) {
  const games = <RecordGames columns={COLUMNS} />;
  return (
    <RecordScope page={model.record} view={model.view} visitKey="venue-rows">
      <RecordTop model={model} titleId="venue-title" />
      {model.single ? (
        <RecordSections>{games}</RecordSections>
      ) : (
        <VenueToc>
          <RecordSections>
            <LeadersBlock />
            <RecordPair>
              <RecordTable />
              <MemoryGames />
            </RecordPair>
            {games}
          </RecordSections>
        </VenueToc>
      )}
    </RecordScope>
  );
}
