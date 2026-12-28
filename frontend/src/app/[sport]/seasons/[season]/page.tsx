import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AdjacentSeasons } from "@/components/season/adjacent-seasons";
import { CollectSection } from "@/components/season/collect-section";
import { LeadersSection } from "@/components/season/leaders-section";
import { NumbersSection } from "@/components/season/numbers-section";
import { SeasonGames } from "@/components/season/season-games";
import { SeasonHero } from "@/components/season/season-hero";
import { SquadSection } from "@/components/season/squad-section";
import { TablesSection } from "@/components/season/tables-section";
import { NotesSection } from "@/components/ui/notes/notes-section";
import { NotesFrame, NotesMargin, PageNotes } from "@/components/ui/notes/page-notes";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import { PageToc } from "@/components/ui/page-toc/page-toc";
import { getSeasonGames } from "@/lib/api/client";
import type { SeasonGames as SeasonGamesData, Sport } from "@/lib/api/types";
import { collectItems, hasNumber } from "@/lib/collect";
import { leadersModel } from "@/lib/leaders";
import { seasonNotes } from "@/lib/notes/placeholder";
import { parseSeasonSlug, parseSport } from "@/lib/params";
import { links } from "@/lib/routes";
import { seasonGamesModel } from "@/lib/season/games";
import { seasonHeroModel } from "@/lib/season/hero";
import { numbersModel } from "@/lib/season/numbers";
import { LEADERS_PREFIX, NUMBERS_PREFIX } from "@/lib/season/section-ids";
import { squadModel } from "@/lib/season/squad";
import { tablesModel } from "@/lib/season/tables";
import { seasonToc } from "@/lib/season/toc";
import { seasonValue } from "@/lib/songs/filters";
import styles from "./page.module.css";

type Loaded = { sport: Sport; data: SeasonGamesData };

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
  return { title: seasonHeroModel(data, data).pageTitle };
}

export default async function SeasonPage(props: PageProps<"/[sport]/seasons/[season]">) {
  const { sport: sportParam, season } = await props.params;
  const { sport, data } = await loadSeason(sportParam, season);
  // The neighbours are the API's, from the sport's list of seasons, never arithmetic on a label.
  const { previous, next } = data;
  const adjacent = (variant: "hero" | "row") => (
    <AdjacentSeasons variant={variant} sport={sport} previous={previous} next={next} />
  );
  const hasAdjacent = previous !== null || next !== null;
  const squad = squadModel(data);
  const tables = tablesModel(data);
  const kinds = seasonGamesModel(data);
  const leaders = leadersModel(data.leaders, sport, LEADERS_PREFIX);
  const numbers = numbersModel(data.numbers, sport, NUMBERS_PREFIX);
  // Items belong to games: a season with none has no tiles, nor one with no number on any tile.
  const items = collectItems(data.collectibles);
  const collect = data.games.length > 0 && hasNumber(items, data.song_count);
  // The songs tile opens the songs page filtered to this sport and season, with the same number.
  const songsHref =
    data.song_count > 0 ? links.songs({ sport, season: seasonValue(data.season.label) }) : null;
  const songs = songsHref === null ? undefined : { count: data.song_count, href: songsHref };
  const toc = seasonToc(squad, kinds, leaders, collect, tables, numbers);
  const { notes, at } = seasonNotes(squad, tables, kinds);
  const sections = (
    <PageColumn>
      <PageSections className={styles.sections}>
        {collect && <CollectSection items={items} songs={songs} />}
        {numbers !== null && <NumbersSection model={numbers} />}
        {squad !== null && <SquadSection model={squad} notes={at} />}
        {tables !== null && <TablesSection model={tables} notes={at} />}
        {leaders !== null && <LeadersSection model={leaders} />}
        <SeasonGames kinds={kinds} sport={sport} noGames={data.games.length === 0} notes={at} />
        <NotesSection notes={notes} />
      </PageSections>
    </PageColumn>
  );
  return (
    <>
      <SeasonHero
        model={seasonHeroModel(data, data)}
        sport={sport}
        topEnd={hasAdjacent ? adjacent("hero") : undefined}
      />
      {hasAdjacent && <PageColumn>{adjacent("row")}</PageColumn>}
      <PageNotes notes={notes}>
        {toc === null ? (
          <NotesFrame notes={notes}>{sections}</NotesFrame>
        ) : (
          <PageToc parts={toc} below={<NotesMargin notes={notes} />}>
            {sections}
          </PageToc>
        )}
      </PageNotes>
    </>
  );
}
