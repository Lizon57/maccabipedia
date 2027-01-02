// The filters of "כל השחקנים" as the shared filter panel takes them (T145): positions as rows,
// decades as tiles, each with how many it would leave with the other filters as they are. Pure.
import type { PlayerRow, Sport } from "../api/types";
import { formatNumber } from "../format";
import {
  decadeText,
  NO_POSITION_LABEL,
  PLAYERS_DECADE_LABEL,
  PLAYERS_POSITION_LABEL,
  PLAYERS_SEARCH_LABEL,
  POSITION_LABEL,
  POSITIONS_BY_SPORT,
  playersShowText,
} from "../labels";
import type {
  FilterFields,
  FilterGroup,
  FilterOption,
  FilterPanelModel,
} from "../portal/filter-panel";
import { paths } from "../routes";
import { type PlayersFilters, type PositionChoice, SHOWN_STEP } from "./address";
import { pickPlayers } from "./select";

const positionsOf = (sport: Sport): PositionChoice[] => [...POSITIONS_BY_SPORT[sport], "none"];

const positionLabel = (position: PositionChoice): string =>
  position === "none" ? NO_POSITION_LABEL : POSITION_LABEL[position];

/** The decades somebody of the sport played in, newest first. */
const decadesOf = (rows: readonly PlayerRow[]): number[] =>
  [...new Set(rows.flatMap((row) => row.decades))].sort((a, b) => b - a);

/** The filters without a position of another sport or a decade nobody played in. */
export function fittingFilters(asked: PlayersFilters, rows: readonly PlayerRow[]): PlayersFilters {
  const { sport, position, decade } = asked;
  return {
    ...asked,
    position: position !== null && positionsOf(sport).includes(position) ? position : null,
    decade: decade !== null && decadesOf(rows).includes(decade) ? decade : null,
  };
}

/** Every parameter of the address, "" for one at its default. */
function fieldsOf({ sport, q, position, decade, sort, show }: PlayersFilters): FilterFields {
  return {
    sport: sport === "football" ? "" : sport,
    tab: "all",
    q,
    position: position ?? "",
    decade: decade === null ? "" : String(decade),
    sort: sort === "games" ? "" : sort,
    show: show > SHOWN_STEP ? String(show) : "",
  };
}

function groupsOf(rows: readonly PlayerRow[], filters: PlayersFilters): FilterGroup[] {
  const option = <N extends "position" | "decade">(
    name: N,
    value: NonNullable<PlayersFilters[N]>,
    label: string,
  ): FilterOption => {
    const current = filters[name] === value;
    const left = pickPlayers(rows, { ...filters, [name]: value }).length;
    return {
      value: String(value),
      label,
      count: formatNumber(left),
      href: paths.players({ ...filters, [name]: current ? null : value, show: SHOWN_STEP }),
      current,
      empty: left === 0 && !current,
    };
  };
  const groups: FilterGroup[] = [
    {
      key: "position",
      label: PLAYERS_POSITION_LABEL,
      look: "options",
      options: positionsOf(filters.sport).map((position) =>
        option("position", position, positionLabel(position)),
      ),
    },
  ];
  const decades = decadesOf(rows);
  // One tile is no choice.
  if (decades.length > 1) {
    groups.push({
      key: "decade",
      label: PLAYERS_DECADE_LABEL,
      look: "tiles",
      options: decades.map((decade) => option("decade", decade, decadeText(decade))),
    });
  }
  return groups;
}

/** What is chosen, the search first: each with its words and the address without it. */
export function playersChips(
  filters: PlayersFilters,
): { key: string; label: string; href: string }[] {
  const { q, position, decade } = filters;
  const without = (change: Partial<PlayersFilters>) =>
    paths.players({ ...filters, ...change, show: SHOWN_STEP });
  return [
    ...(q === "" ? [] : [{ key: "q", label: `"${q}"`, href: without({ q: "" }) }]),
    ...(position === null
      ? []
      : [{ key: "position", label: positionLabel(position), href: without({ position: null }) }]),
    ...(decade === null
      ? []
      : [{ key: "decade", label: decadeText(decade), href: without({ decade: null }) }]),
  ];
}

export function playersPanel(
  rows: readonly PlayerRow[],
  filters: PlayersFilters,
  found: number,
): FilterPanelModel {
  const { sport, sort, q, position, decade } = filters;
  const on = [position, decade].filter((each) => each !== null).length;
  return {
    path: paths.players(),
    fields: fieldsOf(filters),
    searchLabel: PLAYERS_SEARCH_LABEL,
    groups: groupsOf(rows, filters),
    more: [],
    on,
    clearHref: on === 0 && q === "" ? null : paths.players({ sport, tab: "all", sort }),
    done: playersShowText(found),
  };
}
