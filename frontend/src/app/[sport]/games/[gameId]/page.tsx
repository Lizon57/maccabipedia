import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { GameView } from "@/components/game/game-view";
import { getGame } from "@/lib/api/client";
import { gameModel } from "@/lib/game/model";
import { parseGameId, parseSport } from "@/lib/params";

/** Validates the URL parameters, then fetches the game once per request (shared by the
 * metadata and the page). A bad sport, a malformed ID, or no such game in this sport: 404. */
const loadGame = cache(async (sportParam: string, idParam: string) => {
  const sport = parseSport(sportParam);
  const id = parseGameId(idParam);
  if (sport === null || id === null) notFound();
  const game = await getGame(sport, id);
  if (game === null) notFound();
  return gameModel(game);
});

export async function generateMetadata(
  props: PageProps<"/[sport]/games/[gameId]">,
): Promise<Metadata> {
  const { sport, gameId } = await props.params;
  return { title: (await loadGame(sport, gameId)).hero.pageTitle };
}

export default async function GamePage(props: PageProps<"/[sport]/games/[gameId]">) {
  const { sport, gameId } = await props.params;
  return <GameView model={await loadGame(sport, gameId)} />;
}
