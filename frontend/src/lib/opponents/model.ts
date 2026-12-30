// The opponents portal (T58): what differs from the other portals (`lib/portal/model.ts`).
import type { OpponentList, OpponentRow, Sport } from "../api/types";
import { OPPONENTS_WORDS } from "../labels";
import type { PortalFilters } from "../portal/address";
import { type Portal, type PortalModel, portalModel } from "../portal/model";
import {
  COUNTRY_FILTER,
  DECADE_FILTER,
  KIND_FILTER,
  RECORD_FILTER,
  SEASON_FILTER,
} from "../portal/rules";
import { opponentHref, paths } from "../routes";

/** The clubs of each branch, most games first, as the API lists them. */
export type OpponentLists = Readonly<Record<Sport, OpponentList>>;

const OPPONENTS: Portal<OpponentRow> = {
  path: paths.opponents(),
  words: OPPONENTS_WORDS,
  hrefOf: opponentHref,
  placeOf: (row) => row.country,
  detailsOf: () => null,
  filters: [SEASON_FILTER, KIND_FILTER, COUNTRY_FILTER, RECORD_FILTER, DECADE_FILTER],
};

export const opponentsModel = (asked: PortalFilters, lists: OpponentLists): PortalModel =>
  portalModel(OPPONENTS, asked, {
    football: lists.football.opponents,
    basketball: lists.basketball.opponents,
    volleyball: lists.volleyball.opponents,
  });
