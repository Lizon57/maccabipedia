import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AdjacentGames } from "@/components/game/adjacent-games";
import { Boxscore } from "@/components/game/boxscore";
import { GameHero } from "@/components/game/game-hero";
import { PageColumn } from "@/components/ui/page-column";
import { getGame } from "@/lib/api/client";
import type { GameDetail, Sport } from "@/lib/api/types";
import { gameHeroModel } from "@/lib/game/hero";
import { parseGameId, parseSport } from "@/lib/params";

type Loaded = { sport: Sport; game: GameDetail };

/** Validates the URL parameters, then fetches the game once per request (shared by the
 * metadata and the page). A bad sport, a malformed ID, or no such game in this sport: 404. */
const loadGame = cache(async (sportParam: string, idParam: string): Promise<Loaded> => {
  const sport = parseSport(sportParam);
  const id = parseGameId(idParam);
  if (sport === null || id === null) notFound();
  const game = await getGame(sport, id);
  if (game === null) notFound();
  return { sport, game };
});

export async function generateMetadata(
  props: PageProps<"/[sport]/games/[gameId]">,
): Promise<Metadata> {
  const { sport, gameId } = await props.params;
  const { game } = await loadGame(sport, gameId);
  return { title: gameHeroModel(game).pageTitle };
}

export default async function GamePage(props: PageProps<"/[sport]/games/[gameId]">) {
  const { sport: sportParam, gameId } = await props.params;
  const { sport, game } = await loadGame(sportParam, gameId);
  const adjacent = (variant: "hero" | "row") => (
    <AdjacentGames variant={variant} sport={sport} previous={game.previous} next={game.next} />
  );
  // A sport with a single game has neither link: render no slot and no empty column.
  const hasAdjacent = game.previous !== null || game.next !== null;
  return (
    <>
      <GameHero
        model={gameHeroModel(game)}
        sport={sport}
        topEnd={hasAdjacent ? adjacent("hero") : undefined}
      />
      {hasAdjacent && <PageColumn>{adjacent("row")}</PageColumn>}
      <PageColumn>
        <Boxscore game={game} sport={sport} />
      </PageColumn>
    </>
  );
}
