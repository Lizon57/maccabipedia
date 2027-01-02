import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { SeasonView } from "@/components/season/season-view";
import { getSeasonGames } from "@/lib/api/client";
import { libraryCover } from "@/lib/library/cover";
import { parseSeasonSlug, parseSport } from "@/lib/params";
import { seasonModel } from "@/lib/season/model";

/** Validates the URL parameters, then fetches the season once per request (shared by the
 * metadata and the page). A bad sport, a malformed slug, or no such season in this sport: 404. */
const loadSeason = cache(async (sportParam: string, slugParam: string) => {
  const sport = parseSport(sportParam);
  const slug = parseSeasonSlug(slugParam);
  if (sport === null || slug === null) notFound();
  const data = await getSeasonGames(sport, slug);
  if (data === null) notFound();
  return seasonModel(data, libraryCover);
});

export async function generateMetadata(
  props: PageProps<"/[sport]/seasons/[season]">,
): Promise<Metadata> {
  const { sport, season } = await props.params;
  return { title: (await loadSeason(sport, season)).hero.pageTitle };
}

export default async function SeasonPage(props: PageProps<"/[sport]/seasons/[season]">) {
  const { sport, season } = await props.params;
  return <SeasonView model={await loadSeason(sport, season)} />;
}
