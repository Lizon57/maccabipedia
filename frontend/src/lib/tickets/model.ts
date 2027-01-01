// The tickets portal's view-model (T183): the banner, the box's lists and counts, and then the
// shelves, or the results when anything is filtered. Built on the server from the address and the
// three branches' lists, so the browser never gets the full list. Pure.
import type { TicketList } from "@/lib/api/types";
import type { BannerSlide } from "@/lib/banner-slide";
import { moreOf, type Option, type ResultsModel } from "@/lib/browse";
import type { Picture } from "@/lib/collectibles/picture";
import { FAIL_FILTERED_TEXT, FAIL_TEXT } from "@/lib/labels";
import { onePlace, type TocPart } from "@/lib/page-toc";
import { pictureKey, type ViewerList, type ViewerLists } from "@/lib/picture-viewer/types";
import { bannerSlides } from "./banner";
import { type TicketTile, ticketPicture, ticketTile } from "./card";
import { type Filters, isFiltered, parseFilters, ticketsQuery } from "./filters";
import { PORTALS, type PortalKey } from "./portals";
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
import { buildShelves, SHELF_SIZE, type ShelfModel, shelfId } from "./shelves";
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
  portal: PortalKey;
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
  /** The pictures the viewer goes through: the results, or each shelf. */
  viewer: ViewerLists;
  /** The table of contents: the shelves; empty over results. */
  toc: TocPart[];
};

/** The rows' tiles, and the list of those with a picture. `total`: how many the list they are cut
 * from holds. */
function viewed(
  key: string,
  rows: readonly TicketRow[],
  total: number,
  picturesOf: PicturesOf,
  filters?: Filters,
): { tiles: TicketTile[]; list: ViewerList } {
  const pictures: ViewerList["pictures"] = [];
  const tiles = rows.map((row) => {
    const stored = picturesOf(row.wiki_page_id);
    const tile = ticketTile(row, stored, filters);
    if (stored === null) return tile;
    pictures.push(ticketPicture(row, tile, stored));
    return { ...tile, view: pictureKey(key, pictures.length - 1) };
  });
  return { tiles, list: { partial: pictures.length < total, pictures } };
}

function resultsModel(
  matches: readonly TicketRow[],
  filters: Filters,
  picturesOf: PicturesOf,
  portal: PortalKey,
): { results: TicketsResultsModel; viewer: ViewerLists } {
  const cards = cardsIn(matches);
  const shown = matches.slice(0, filters.show);
  const { tiles, list } = viewed("results", shown, matches.length, picturesOf, filters);
  const results = {
    found: foundText(portal, matches.length, cards),
    moreWord: moreWord(portal, matches.length, cards),
    tiles,
    more: moreOf(
      matches,
      filters.show,
      (show) => PORTALS[portal].path({ ...filters, show }),
      (row) => cardId({ id: row.wiki_page_id }),
    ),
  };
  return { results, viewer: { results: list } };
}

function shelfModel(
  { key, title, items, all }: ShelfModel,
  picturesOf: PicturesOf,
  portal: PortalKey,
): { shelf: ShelfViewModel; list: ViewerList } {
  // A tile of a shelf says what its "all" list would: the derby's game of two, the season asked.
  const filters =
    all === null
      ? undefined
      : parseFilters(
          Object.fromEntries(new URLSearchParams(ticketsQuery(all.address))),
          PORTALS[portal].kinds,
        );
  // The finals have no filters to choose the game by: of two games, the final is shown.
  const shown =
    key === "finals"
      ? items.map((row) => ({ ...row, games: row.games.filter((game) => game.final) }))
      : items;
  // With no "all" link a full shelf may have left some out.
  const total = all?.count ?? items.length + (items.length === SHELF_SIZE ? 1 : 0);
  const { tiles, list } = viewed(key, shown, total, picturesOf, filters);
  const link =
    all === null
      ? null
      : {
          href: PORTALS[portal].path(all.address),
          label: allText(portal, all.count, all.cards),
        };
  return { shelf: { key, title, all: link, tiles }, list };
}

/** `lists`: the three branches'. */
export function ticketsModel(
  lists: readonly TicketList[],
  asked: Filters,
  picturesOf: PicturesOf,
  portal: PortalKey = "tickets",
): TicketsModel {
  const rows = ticketRows(lists);
  const branch = rows.filter((row) => row.sport === asked.sport);
  const seasons = seasonOptions(branch);
  const clubs = opponentOptions(lists, asked.sport);
  const filters = fitting(asked, seasons, clubs);
  const filtered = isFiltered(filters);
  const selection = selectTickets(rows, filters);
  const shelves = filtered ? [] : buildShelves(branch, clubs, portal);
  const found = filtered ? resultsModel(selection.matches, filters, picturesOf, portal) : null;
  const drawn = shelves.map((shelf) => shelfModel(shelf, picturesOf, portal));
  return {
    portal,
    filters,
    slides: bannerSlides(rows, filters.sport, portal),
    counts: selection.counts,
    seasons,
    opponents: clubs.map((club) => ({ value: String(club.id), label: club.name })),
    clearHref: PORTALS[portal].path({ sport: filters.sport }),
    failureText: filtered ? FAIL_FILTERED_TEXT : FAIL_TEXT,
    results: found?.results ?? null,
    shelves: drawn.map(({ shelf }) => shelf),
    viewer: found?.viewer ?? Object.fromEntries(drawn.map(({ shelf, list }) => [shelf.key, list])),
    toc: shelves.map(({ key, title }) => onePlace(shelfId(key), title)),
  };
}
