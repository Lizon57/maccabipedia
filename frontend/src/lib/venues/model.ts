// The venues portal (T146): what differs from the other portals (`lib/portal-model.ts`), and the
// places that were Maccabi's home.
import type { Sport, VenueList, VenueRow } from "../api/types";
import { gamesText, openedText, seatsText, VENUES_WORDS } from "../labels";
import type { PortalFilters } from "../portal-address";
import { type Portal, type PortalModel, portalModel, rowYears } from "../portal-model";
import { paths } from "../routes";
import type { Years } from "../years";

/** The places of each branch, most games first, as the API lists them. */
export type VenueLists = Readonly<Record<Sport, VenueList>>;

export type HomeModel = { id: number; name: string; games: string; years: Years };

export type VenuesModel = PortalModel & {
  /** The places that were home for a whole season, most seasons first. The number itself is not
   * shown: half of basketball's seasons have no known places, so it would be too low. */
  homes: HomeModel[];
};

const ISRAEL = "ישראל";

/** "תל אביב", "אתונה, יוון": the country is said only abroad. */
function placeOf({ city, country }: VenueRow): string | null {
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

const VENUES: Portal<VenueRow> = {
  path: paths.venues(),
  words: VENUES_WORDS,
  hrefOf: () => null, // a place has no page yet (T148)
  placeOf,
  detailsOf,
  playedOf: (row) => row.places,
};

function homesOf(rows: readonly VenueRow[]): HomeModel[] {
  return rows
    .filter((row) => row.home_seasons > 0)
    .toSorted((a, b) => b.home_seasons - a.home_seasons || b.record.games - a.record.games)
    .map((row) => ({
      id: row.id,
      name: row.name,
      games: gamesText(row.record.games),
      years: rowYears(row),
    }));
}

export const venuesModel = (asked: PortalFilters, lists: VenueLists): VenuesModel => ({
  ...portalModel(VENUES, asked, {
    football: lists.football.venues,
    basketball: lists.basketball.venues,
    volleyball: lists.volleyball.venues,
  }),
  homes: homesOf(lists[asked.sport].venues),
});
