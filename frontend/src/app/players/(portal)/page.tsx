import type { Metadata } from "next";
import { PlayersView } from "@/components/players/players-view";
import {
  getCurrentSquad,
  getPlayerLeaders,
  getPlayerList,
  getPlayerTitles,
} from "@/lib/api/client";
import { type PlayersFilters, parsePlayersAddress } from "@/lib/players/address";
import { type PlayersAnswers, playersModel } from "@/lib/players/model";
import { israelToday } from "@/lib/today";

export const metadata: Metadata = {
  title: "שחקנים",
  description:
    "שחקני מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: הסגל הנוכחי, שיאני כל הזמנים וכל השחקנים",
};

/** Only the open tab's data is asked for, and so sent. */
async function answersOf(filters: PlayersFilters): Promise<PlayersAnswers> {
  const { sport, tab } = filters;
  if (tab === "leaders") {
    const [leaders, titles] = await Promise.all([getPlayerLeaders(sport), getPlayerTitles(sport)]);
    return { tab, leaders, titles };
  }
  if (tab === "all") return { tab, list: await getPlayerList(sport) };
  return { tab, squad: await getCurrentSquad(sport), today: israelToday() };
}

export default async function PlayersRoute(props: PageProps<"/players">) {
  const filters = parsePlayersAddress(await props.searchParams);
  return <PlayersView model={playersModel(filters, await answersOf(filters))} />;
}
