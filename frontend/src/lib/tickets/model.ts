// The tickets portal's view-model (T183): the banner, the box's lists and counts, and then the
// shelves, or the results when anything is filtered. Built on the server from the address and the
// three branches' lists, so the browser never gets the full list. Pure.
import type { TicketList } from "@/lib/api/types";
import type { BannerSlide } from "@/lib/banner-slide";
import { moreOf, type Option, type ResultsModel } from "@/lib/browse";
import type { Picture } from "@/lib/collectibles/picture";
import { FAIL_FILTERED_TEXT, FAIL_TEXT } from "@/lib/labels";
import { onePlace, type TocPart } from "@/lib/page-toc";
import { paths } from "@/lib/routes";
import { bannerSlides } from "./banner";
import { type TicketTile, ticketTile } from "./card";
import { type Filters, isFiltered, parseFilters, ticketsQuery } from "./filters";
import {
  cardsIn,
  fitting,
  opponentOptions,
  seasonOptions,
  selectTickets,
  type TicketCounts,
  type TicketRow,
  ticketRows,
} from "./select";
import { buildShelves, type ShelfModel, shelfId } from "./shelves";
import { allText, foundText, moreWord } from "./words";

/** The stored pictures of an item, by its wiki page ID. */
export type PicturesOf = (pageId: number) => { small: Picture; large: Picture } | null;

/** The id of a card in the results, which the focus after "עוד כרטיסים" looks for. */
export const cardId = ({ id }: { id: number }) => `ticket-${id}`;

export type TicketsResultsModel = ResultsModel<TicketTile> & {
  /** The word of the button under the results, by what the list holds. */
  moreWord: string;
};

export type ShelfViewModel = {
  key: string;
  title: string;
  /** The "all" link; none for the finals. */
  all: { href: string; label: string } | null;
  tiles: TicketTile[];
};

export type TicketsModel = {
  filters: Filters;
  slides: BannerSlide[];
  counts: TicketCounts;
  seasons: Option[];
  opponents: Option[];
  /** The portal with nothing filtered, in the same branch. */
  clearHref: string;
  /** What the loader says when the list did not come. */
  failureText: string;
  /** Null when nothing is filtered: the shelves are drawn. */
  results: TicketsResultsModel | null;
  shelves: ShelfViewModel[];
  /** The table of contents: the shelves; empty over results. */
  toc: TocPart[];
};

function resultsModel(
  matches: readonly TicketRow[],
  filters: Filters,
  picturesOf: PicturesOf,
): TicketsResultsModel {
  const cards = cardsIn(matches);
  return {
    found: foundText(matches.length, cards),
    moreWord: moreWord(matches.length, cards),
    tiles: matches
      .slice(0, filters.show)
      .map((row) => ticketTile(row, picturesOf(row.wiki_page_id), filters)),
    more: moreOf(
      matches,
      filters.show,
      (show) => paths.tickets({ ...filters, show }),
      (row) => cardId({ id: row.wiki_page_id }),
    ),
  };
}

function shelfModel(
  { key, title, items, all }: ShelfModel,
  picturesOf: PicturesOf,
): ShelfViewModel {
  // A tile of a shelf says what its "all" list would: the derby's game of two, the season asked.
  const filters =
    all === null
      ? undefined
      : parseFilters(Object.fromEntries(new URLSearchParams(ticketsQuery(all.address))));
  // The finals have no filters to choose the game by: of two games, the final is shown.
  const shown =
    key === "finals"
      ? items.map((row) => ({ ...row, games: row.games.filter((game) => game.final) }))
      : items;
  return {
    key,
    title,
    all:
      all === null
        ? null
        : { href: paths.tickets(all.address), label: allText(all.count, all.cards) },
    tiles: shown.map((row) => ticketTile(row, picturesOf(row.wiki_page_id), filters)),
  };
}

/** `lists`: the three branches'. */
export function ticketsModel(
  lists: readonly TicketList[],
  asked: Filters,
  picturesOf: PicturesOf,
): TicketsModel {
  const rows = ticketRows(lists);
  const branch = rows.filter((row) => row.sport === asked.sport);
  const seasons = seasonOptions(branch);
  const clubs = opponentOptions(lists, asked.sport);
  const filters = fitting(asked, seasons, clubs);
  const filtered = isFiltered(filters);
  const selection = selectTickets(rows, filters);
  const shelves = filtered ? [] : buildShelves(branch, clubs);
  return {
    filters,
    slides: bannerSlides(rows, filters.sport),
    counts: selection.counts,
    seasons,
    opponents: clubs.map((club) => ({ value: String(club.id), label: club.name })),
    clearHref: paths.tickets({ sport: filters.sport }),
    failureText: filtered ? FAIL_FILTERED_TEXT : FAIL_TEXT,
    results: filtered ? resultsModel(selection.matches, filters, picturesOf) : null,
    shelves: shelves.map((shelf) => shelfModel(shelf, picturesOf)),
    toc: shelves.map(({ key, title }) => onePlace(shelfId(key), title)),
  };
}
