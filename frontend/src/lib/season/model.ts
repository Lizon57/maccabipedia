// Everything the season page shows, as data (T129): the hero with the neighbouring seasons, each
// section's model, the table of contents and the notes. No React nodes.
import type { Article, SeasonGames, Sport } from "../api/types";
import { type CollectItems, collectItems, hasNumber } from "../collect";
import { type LeadersModel, leadersModel } from "../leaders";
import { type LibraryTile, libraryTile } from "../library/tile";
import type { CoverOf } from "../library/words";
import type { PageNotesModel } from "../notes/notes";
import { seasonNotes } from "../notes/placeholder";
import type { TocPart } from "../page-toc";
import { links } from "../routes";
import { seasonValue } from "../songs/filters";
import { type KindTab, seasonGamesModel } from "./games";
import { type SeasonHeroModel, seasonHeroModel } from "./hero";
import { type NumbersModel, numbersModel } from "./numbers";
import { LEADERS_PREFIX, NUMBERS_PREFIX } from "./section-ids";
import { type SquadModel, squadModel } from "./squad";
import { type TablesModel, tablesModel } from "./tables";
import { seasonToc } from "./toc";

export type SeasonModel = {
  sport: Sport;
  /** Holds the page's title and the previous and next seasons too. */
  hero: SeasonHeroModel;
  /** null: no tiles (a season with no game, or with no number on any tile). */
  collect: { items: CollectItems; songs: { count: number; href: string } | undefined } | null;
  /** The library's reviews of the season (T196); empty: no section. */
  library: LibraryTile[];
  numbers: NumbersModel | null;
  squad: SquadModel | null;
  tables: TablesModel | null;
  leaders: LeadersModel | null;
  kinds: KindTab[];
  /** The season has no game at all, not even an unofficial one. */
  noGames: boolean;
  /** Articles on other sites; empty: no section. */
  articles: Article[];
  toc: TocPart[];
  notes: PageNotesModel;
};

/** The songs tile opens the songs page filtered to this sport and season, with the same number. */
function songsOf(data: SeasonGames) {
  const href =
    data.song_count > 0
      ? links.songs({ sport: data.sport, season: seasonValue(data.season.label) })
      : null;
  return href === null ? undefined : { count: data.song_count, href };
}

export function seasonModel(data: SeasonGames, coverOf: CoverOf = () => null): SeasonModel {
  const { sport } = data;
  const squad = squadModel(data);
  const tables = tablesModel(data);
  const kinds = seasonGamesModel(data);
  const leaders = leadersModel(data.leaders, sport, LEADERS_PREFIX);
  const numbers = numbersModel(data.numbers, sport, NUMBERS_PREFIX);
  // Items belong to games: a season with none has no tiles, nor one with no number on any tile.
  const items = collectItems(data.collectibles, {
    sport,
    season: seasonValue(data.season.label),
  });
  const noGames = data.games.length === 0;
  const hasCollect = !noGames && hasNumber(items, data.song_count);
  return {
    sport,
    // The neighbours are the API's, from the sport's list of seasons, never arithmetic on a label.
    hero: seasonHeroModel(data, data),
    collect: hasCollect ? { items, songs: songsOf(data) } : null,
    library: data.library.map((row) => libraryTile(row, coverOf)),
    numbers,
    squad,
    tables,
    leaders,
    kinds,
    noGames,
    articles: data.articles,
    toc: seasonToc(
      squad,
      kinds,
      leaders,
      hasCollect,
      tables,
      numbers,
      noGames,
      data.articles.length > 0,
      data.library.length > 0,
    ),
    notes: seasonNotes(squad, tables, kinds),
  };
}
