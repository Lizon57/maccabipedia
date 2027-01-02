import type { Metadata } from "next";
import { PlayersView } from "@/components/players/players-view";
import {
  getCurrentSquad,
  getPlayerLeaders,
  getPlayerList,
  getPlayerTitles,
} from "@/lib/api/client";
import type { Sport } from "@/lib/api/types";
import { log } from "@/lib/log";
import { SPORTS } from "@/lib/params";
import { askFitting } from "@/lib/player-filters";
import { type PlayersFilters, parsePlayersAddress } from "@/lib/players/address";
import { type PlayersAnswers, playersModel } from "@/lib/players/model";
import { israelToday } from "@/lib/today";

export const metadata: Metadata = {
  title: "שחקנים",
  description:
    "שחקני מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: הסגל הנוכחי, שיאני כל הזמנים וכל השחקנים",
};

/** The other branches' players, asked only while a filter is on: they say what a move there keeps.
 * One that does not come is empty, so its link drops the filters and the page still opens. */
async function othersOf<Player>(
  filters: PlayersFilters,
  ask: (sport: Sport) => Promise<readonly Player[]>,
): Promise<Partial<Record<Sport, readonly Player[]>>> {
  const { origin, position, when, title, games, has, cup } = filters;
  if ([origin, position, when, title, games, has, cup].every((each) => each === null)) return {};
  const others = SPORTS.filter((sport) => sport !== filters.sport);
  const players = await Promise.all(
    others.map((sport) =>
      ask(sport).catch((error: unknown) => {
        log("warning", "branch_links_unknown", `No players of ${sport} for its link`, { error });
        return [];
      }),
    ),
  );
  return Object.fromEntries(players.map((each, at) => [others[at], each]));
}

/** Only the open tab's data is asked for, and so sent. With it the filters as they fit the sport. */
async function answersOf(
  filters: PlayersFilters,
): Promise<{ filters: PlayersFilters; answers: PlayersAnswers }> {
  const { sport, tab } = filters;
  if (tab === "squad") {
    const [others, squad] = await Promise.all([
      othersOf(filters, async (each) => (await getCurrentSquad(each)).players),
      getCurrentSquad(sport),
    ]);
    return { filters, answers: { tab, others, squad, today: israelToday() } };
  }
  const lists = othersOf(filters, async (each) => (await getPlayerList(each)).players);
  if (tab === "all") {
    const [others, list] = await Promise.all([lists, getPlayerList(sport)]);
    return { filters, answers: { tab, others, list } };
  }
  const [others, { filters: fitted, answer }] = await Promise.all([
    lists,
    askFitting(
      sport,
      filters,
      (f) => Promise.all([getPlayerLeaders(sport, f), getPlayerTitles(sport, f)]),
      ([leaders, titles]) => ({ decades: leaders.decades, cups: titles.cups }),
    ),
  ]);
  const [leaders, titles] = answer;
  return { filters: { ...filters, ...fitted }, answers: { tab, others, leaders, titles } };
}

export default async function PlayersRoute(props: PageProps<"/players">) {
  const asked = parsePlayersAddress(await props.searchParams);
  const { filters, answers } = await answersOf(asked);
  return <PlayersView model={playersModel(filters, answers)} />;
}
