import { CareerView } from "@/components/ui/career/career-view";
import type { PlayerModel } from "@/lib/player/model";

export const PLAYER_TITLE_ID = "player-title";

/** The whole player page under the header. */
export function PlayerView({ model }: { model: PlayerModel }) {
  return <CareerView model={model} titleId={PLAYER_TITLE_ID} />;
}
