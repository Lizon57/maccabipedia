import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CabinetView } from "@/components/titles/cabinet-view";
import { getPlayerTitles, getTitles } from "@/lib/api/client";
import { parseSport } from "@/lib/params";
import { cabinetModel } from "@/lib/titles/model";

/** Validates the address, then fetches and builds once per request (shared by the metadata and the
 * page). A bad sport: 404. */
const loadCabinet = cache(async (sportParam: string) => {
  const sport = parseSport(sportParam);
  if (sport === null) notFound();
  const [titles, players] = await Promise.all([getTitles(), getPlayerTitles(sport)]);
  return cabinetModel(titles, sport, players);
});

export async function generateMetadata(props: PageProps<"/[sport]/titles">): Promise<Metadata> {
  const { pageTitle, description } = await loadCabinet((await props.params).sport);
  return { title: pageTitle, description };
}

export default async function CabinetRoute(props: PageProps<"/[sport]/titles">) {
  return <CabinetView model={await loadCabinet((await props.params).sport)} />;
}
