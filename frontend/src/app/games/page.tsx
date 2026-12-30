import type { Metadata } from "next";
import { GamesSearchView } from "@/components/games-search/games-search-view";
import { searchGames } from "@/lib/api/client";
import { parseGamesAddress } from "@/lib/games-search/filters";
import { loadSearch } from "@/lib/games-search/load";
import { gamesSearchModel } from "@/lib/games-search/model";
import { SEARCH_TITLE } from "@/lib/games-search/words";

export const metadata: Metadata = {
  title: SEARCH_TITLE,
  description:
    "חיפוש בכל משחקי מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: לפי יריבה, מפעל, עונה, אצטדיון, מאמן ותוצאה",
};

export default async function GamesSearchRoute(props: PageProps<"/games">) {
  const address = parseGamesAddress(await props.searchParams);
  const { filters, found } = await loadSearch(address, searchGames);
  return <GamesSearchView model={gamesSearchModel(filters, found)} />;
}
