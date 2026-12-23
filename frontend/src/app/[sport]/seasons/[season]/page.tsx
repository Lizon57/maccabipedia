import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AdjacentSeasons } from "@/components/season/adjacent-seasons";
import { SeasonGames } from "@/components/season/season-games";
import { SeasonHero } from "@/components/season/season-hero";
import { SquadSection } from "@/components/season/squad-section";
import { PageColumn } from "@/components/ui/page-column";
import { PageToc } from "@/components/ui/page-toc/page-toc";
import { getSeasonGames } from "@/lib/api/client";
import type { SeasonGames as SeasonGamesData, Sport } from "@/lib/api/types";
import { parseSeasonSlug, parseSport } from "@/lib/params";
import { seasonGamesModel } from "@/lib/season/games";
import { seasonHeroModel } from "@/lib/season/hero";
import { adjacentSeasons, loadSeasonList } from "@/lib/season/list";
import { squadModel } from "@/lib/season/squad";
import { seasonToc } from "@/lib/season/toc";

type Loaded = { sport: Sport; data: SeasonGamesData };

const NO_NEIGHBOURS = { previous: null, next: null };

/** Validates the URL parameters, then fetches the season once per request (shared by the
 * metadata and the page). A bad sport, a malformed slug, or no such season in this sport: 404. */
const loadSeason = cache(async (sportParam: string, slugParam: string): Promise<Loaded> => {
  const sport = parseSport(sportParam);
  const slug = parseSeasonSlug(slugParam);
  if (sport === null || slug === null) notFound();
  const data = await getSeasonGames(sport, slug);
  if (data === null) notFound();
  return { sport, data };
});

export async function generateMetadata(
  props: PageProps<"/[sport]/seasons/[season]">,
): Promise<Metadata> {
  const { sport, season } = await props.params;
  const { data } = await loadSeason(sport, season);
  return { title: seasonHeroModel(data, NO_NEIGHBOURS).pageTitle };
}

export default async function SeasonPage(props: PageProps<"/[sport]/seasons/[season]">) {
  const { sport: sportParam, season } = await props.params;
  const { sport, data } = await loadSeason(sportParam, season);
  // Neighbours come from the sport's list of seasons; without the list there are none.
  const list = await loadSeasonList(sport);
  const { previous, next } = list ? adjacentSeasons(list, data.season.slug) : NO_NEIGHBOURS;
  const adjacent = (variant: "hero" | "row") => (
    <AdjacentSeasons variant={variant} sport={sport} previous={previous} next={next} />
  );
  const hasAdjacent = previous !== null || next !== null;
  const squad = squadModel(data);
  const kinds = seasonGamesModel(data);
  const toc = seasonToc(squad, kinds);
  const sections = (
    <>
      {squad !== null && <SquadSection model={squad} />}
      <SeasonGames kinds={kinds} noGames={data.games.length === 0} />
    </>
  );
  return (
    <>
      <SeasonHero
        model={seasonHeroModel(data, { previous, next })}
        sport={sport}
        topEnd={hasAdjacent ? adjacent("hero") : undefined}
      />
      {hasAdjacent && <PageColumn>{adjacent("row")}</PageColumn>}
      {toc === null ? sections : <PageToc parts={toc}>{sections}</PageToc>}
    </>
  );
}
