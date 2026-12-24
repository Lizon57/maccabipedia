import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PlayerView } from "@/components/player/player-view";
import { getPlayer } from "@/lib/api/client";
import type { PlayerPage } from "@/lib/api/types";
import { parsePlayerId } from "@/lib/params";
import { playerModel } from "@/lib/player/model";
import { israelToday } from "@/lib/today";

/** Validates the address, then fetches the player once per request (shared by the metadata and the
 * page). A malformed ID, or no page for him (an opponent, a name never in an official game): 404.
 * The page answers in every build; `BUILT.player` only switches the links to it (T32). */
const loadPlayer = cache(async (idParam: string): Promise<PlayerPage> => {
  const id = parsePlayerId(idParam);
  if (id === null) notFound();
  const page = await getPlayer(id);
  if (page === null) notFound();
  return page;
});

export async function generateMetadata(props: PageProps<"/players/[playerId]">): Promise<Metadata> {
  const { playerId } = await props.params;
  const page = await loadPlayer(playerId);
  return { title: playerModel(page, israelToday()).pageTitle };
}

export default async function PlayerPageRoute(props: PageProps<"/players/[playerId]">) {
  const { playerId } = await props.params;
  const page = await loadPlayer(playerId);
  // Today in Israel, asked for once and passed down: the age is worked out from it.
  return <PlayerView model={playerModel(page, israelToday())} />;
}
