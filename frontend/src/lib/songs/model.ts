// The songs portal's view-model (T50): the banner, the box's lists and counts, and then the
// shelves, or the results when anything is filtered. Built on the server from the address and the
// rows, so the browser never gets the full list. Pure.
import type { SongRow } from "@/lib/api/types";
import type { BannerSlide } from "@/lib/banner-slide";
import { formatNumber } from "@/lib/format";
import { FAIL_FILTERED_TEXT, FAIL_TEXT } from "@/lib/labels";
import { onePlace, type TocPart } from "@/lib/page-toc";
import { paths } from "@/lib/routes";
import { searchKey } from "@/lib/search-key";
import { bannerSlides } from "./banner";
import { type SongTile, songTile, UNKNOWN_SEASON_LABEL, type Without } from "./card";
import { FIRST_SHOWN, type Filters, isFiltered, MORE_SHOWN, withFilters } from "./filters";
import {
  organisationOptions,
  type SeasonOption,
  type SongCounts,
  seasonOptions,
  selectSongs,
} from "./select";
import { buildShelves, type ShelfModel, shelfId } from "./shelves";
import { stillOf } from "./stills";

/** The id of a card in the results, which the focus after "עוד שירים" looks for. */
export const cardId = ({ id }: { id: number }) => `song-${id}`;

/** "N שירים" in Hebrew: "שיר אחד" for one. */
export function foundText(count: number): string {
  return count === 1 ? "שיר אחד" : `${formatNumber(count)} שירים`;
}

export type ResultsModel = {
  /** How many the filters pick, in words. */
  found: string;
  /** The tiles on screen; none for the empty answer. */
  tiles: SongTile[];
  /** "עוד שירים (N)": null when all are shown. */
  more: { left: number; href: string; focusId: string } | null;
};

export function resultsModel(matches: readonly SongRow[], filters: Filters): ResultsModel {
  const shown = matches.slice(0, filters.show);
  const next = matches[shown.length];
  return {
    found: foundText(matches.length),
    // a tile leaves out what the filters already say
    tiles: shown.map((song) =>
      tileOf(song, { season: filters.season !== null, organisation: filters.org !== null }),
    ),
    more:
      shown.length === 0 || next === undefined
        ? null
        : {
            left: matches.length - shown.length,
            href: paths.songs(
              withFilters(filters, {
                show:
                  filters.show === FIRST_SHOWN
                    ? FIRST_SHOWN + MORE_SHOWN
                    : filters.show + MORE_SHOWN,
              }),
            ),
            focusId: cardId(next),
          },
  };
}

export type SongsModel = {
  filters: Filters;
  slides: BannerSlide[];
  counts: SongCounts;
  seasons: SeasonOption[];
  organisations: string[];
  /** What the loader says when the list did not come. */
  failureText: string;
  /** Null when nothing is filtered: the shelves are drawn. */
  results: ResultsModel | null;
  shelves: ShelfViewModel[];
  /** The table of contents: the shelves; empty over results. */
  toc: TocPart[];
};

const pictureOf = (song: SongRow) => stillOf(song.youtube_id);

const tileOf = (song: SongRow, without?: Without) => songTile(song, pictureOf(song), without);

export type ShelfViewModel = Omit<ShelfModel, "songs"> & { tiles: SongTile[] };

/** The filters without a season or an organisation the box does not list; an organisation spelled
 * another way takes its listed name. */
function fitting(
  asked: Filters,
  seasons: readonly SeasonOption[],
  organisations: readonly string[],
): Filters {
  const org = asked.org === null ? null : searchKey(asked.org);
  return {
    ...asked,
    season: seasons.some((each) => each.value === asked.season) ? asked.season : null,
    org: organisations.find((each) => searchKey(each) === org) ?? null,
  };
}

export function songsModel(rows: readonly SongRow[], asked: Filters): SongsModel {
  const seasons = seasonOptions(rows, UNKNOWN_SEASON_LABEL);
  const organisations = organisationOptions(rows);
  const filters = fitting(asked, seasons, organisations);
  const filtered = isFiltered(filters);
  const selection = selectSongs(rows, filters);
  const shelves = filtered ? [] : buildShelves(rows, (song) => pictureOf(song) !== null);
  return {
    filters,
    slides: bannerSlides(rows).map(({ address, ...slide }) => ({
      ...slide,
      href: paths.songs(address),
    })),
    counts: selection.counts,
    seasons,
    organisations,
    failureText: filtered ? FAIL_FILTERED_TEXT : FAIL_TEXT,
    results: filtered ? resultsModel(selection.matches, filters) : null,
    shelves: shelves.map(({ songs, ...shelf }) => ({
      ...shelf,
      tiles: songs.map((song) => tileOf(song)),
    })),
    toc: shelves.map(({ key, title }) => onePlace(shelfId(key), title)),
  };
}
