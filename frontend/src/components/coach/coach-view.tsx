import { CareerView } from "@/components/ui/career/career-view";
import type { CoachModel } from "@/lib/coach/model";
import { BestGames } from "./best-games";
import { CoachGames } from "./coach-games";

export const COACH_TITLE_ID = "coach-title";

/** The coach page (T135): a career's page, then the best games and every game. */
export function CoachView({ model }: { model: CoachModel }) {
  return (
    <CareerView model={model} titleId={COACH_TITLE_ID} career={model.career}>
      {model.best !== null && <BestGames model={model.best} />}
      <CoachGames games={model.games} sport={model.sport} />
    </CareerView>
  );
}
