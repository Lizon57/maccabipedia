// The venues portal (T146): what differs from the other portals (`lib/portal/model.ts`), and the
// places that were Maccabi's home.
import type { Sport, VenueList, VenueRow } from "../api/types";
import { homeGamesText, openedText, seatsText, VENUES_WORDS } from "../labels";
import type { PortalFilters } from "../portal/address";
import { ISRAEL, PLACES } from "../portal/filters";
import { type Portal, type PortalModel, portalModel } from "../portal/model";
import {
  COUNTRY_FILTER,
  DECADE_FILTER,
  KIND_FILTER,
  portalFilter,
  RECORD_FILTER,
  SEASON_FILTER,
} from "../portal/rules";
import { links, paths } from "../routes";

/** The places of each branch, most games first, as the API lists them. */
export type VenueLists = Readonly<Record<Sport, VenueList>>;

/** `games`: those there as the home team (the owner: no years on the tile). */
export type HomeModel = { id: number; name: string; href: string | null; games: string };

export type VenuesModel = PortalModel & {
  /** The places that were home for a whole season, most home games first. The number of seasons is
   * not shown: half of basketball's have no known places, so it would be too low. */
  homes: HomeModel[];
};

/** "תל אביב", "אתונה, יוון": the country is said only abroad. The venue page says it the same. */
export function placeOf({ city, country }: Pick<VenueRow, "city" | "country">): string | null {
  const abroad = country === ISRAEL && city !== null ? null : country;
  return [city, abroad].filter((part) => part !== null).join(", ") || null;
}

function detailsOf({ opened, seats }: VenueRow): string | null {
  const parts = [
    opened === null ? null : openedText(opened),
    seats === null ? null : seatsText(seats),
  ];
  return parts.filter((part) => part !== null).join(" · ") || null;
}

/** What Maccabi played there: only a place has it. */
const PLACE_FILTER = portalFilter<VenueRow, "place">(
  "place",
  "options",
  () => PLACES,
  (row, place) => row.places.includes(place),
);

const VENUES: Portal<VenueRow> = {
  path: paths.venues(),
  words: VENUES_WORDS,
  hrefOf: (sport, row) => links.venue(sport, row.id),
  placeOf,
  detailsOf,
  filters: [SEASON_FILTER, PLACE_FILTER, KIND_FILTER, COUNTRY_FILTER, RECORD_FILTER, DECADE_FILTER],
};

function homesOf(sport: Sport, rows: readonly VenueRow[]): HomeModel[] {
  return rows
    .filter((row) => row.home_seasons > 0)
    .toSorted((a, b) => b.home_games - a.home_games || a.name.localeCompare(b.name, "he"))
    .map((row) => ({
      id: row.id,
      name: row.name,
      href: links.venue(sport, row.id),
      games: homeGamesText(row.home_games),
    }));
}

export const venuesModel = (asked: PortalFilters, lists: VenueLists): VenuesModel => ({
  ...portalModel(VENUES, asked, {
    football: lists.football.venues,
    basketball: lists.basketball.venues,
    volleyball: lists.volleyball.venues,
  }),
  homes: homesOf(asked.sport, lists[asked.sport].venues),
});
