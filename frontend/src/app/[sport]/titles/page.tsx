import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CabinetView } from "@/components/titles/cabinet-view";
import { getPlayerTitles, getTitles } from "@/lib/api/client";
import { parseSport } from "@/lib/params";
import { askFitting } from "@/lib/player-filters";
import { parsePlayersAddress } from "@/lib/players/address";
import type { QueryParams } from "@/lib/query";
import { cabinetModel } from "@/lib/titles/model";

/** Validates the address, then fetches and builds once per request (shared by the metadata and the
 * page). A bad sport: 404. The filters of "שיאני התארים" are the players portal's; ``query``: the
 * page's, as text, so that `cache` sees one request twice. */
const loadCabinet = cache(async (sportParam: string, query: string) => {
  const sport = parseSport(sportParam);
  if (sport === null) notFound();
  const params: QueryParams = JSON.parse(query);
  const asked = parsePlayersAddress({ ...params, tab: "leaders" });
  const [titles, { filters, answer }] = await Promise.all([
    getTitles(),
    askFitting(
      sport,
      { ...asked, per: "total" },
      (chosen) => getPlayerTitles(sport, chosen),
      (players) => players,
    ),
  ]);
  return cabinetModel(titles, sport, answer, filters, params);
});

async function load(props: PageProps<"/[sport]/titles">) {
  return loadCabinet((await props.params).sport, JSON.stringify(await props.searchParams));
}

export async function generateMetadata(props: PageProps<"/[sport]/titles">): Promise<Metadata> {
  const { pageTitle, description } = await load(props);
  return { title: pageTitle, description };
}

export default async function CabinetRoute(props: PageProps<"/[sport]/titles">) {
  return <CabinetView model={await load(props)} />;
}
