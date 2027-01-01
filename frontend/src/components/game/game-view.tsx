import { PageColumn } from "@/components/ui/page-column";
import { PictureViewer } from "@/components/ui/picture-viewer/picture-viewer";
import type { GameModel } from "@/lib/game/model";
import { AdjacentGames } from "./adjacent-games";
import { Boxscore } from "./boxscore";
import { GameHero } from "./game-hero";

/** The game page: the hero with the previous and next games, then the boxscore with its ticket. */
export function GameView({ model }: { model: GameModel }) {
  const { sport, previous, next } = model;
  const adjacent = (variant: "hero" | "row") => (
    <AdjacentGames variant={variant} sport={sport} previous={previous} next={next} />
  );
  // A sport with a single game has neither link: render no slot and no empty column.
  const hasAdjacent = previous !== null || next !== null;
  return (
    <>
      <GameHero
        model={model.hero}
        sport={sport}
        topEnd={hasAdjacent ? adjacent("hero") : undefined}
      />
      {hasAdjacent && <PageColumn>{adjacent("row")}</PageColumn>}
      <Boxscore model={model.boxscore} keepsakes={model.keepsakes} />
      {model.keepsakes !== null && <PictureViewer lists={model.keepsakes.viewer} />}
    </>
  );
}
