// What a portal with a filter panel draws (opponents T58, venues T146), from the three branches'
// lists: the filters with how many each would leave, the cards they pick and in which order. Each
// portal says only what differs (`Portal`). Pure.
import type { GamesRow, Sport } from "../api/types";
import type { BannerSlide } from "../banner-slide";
import { formatNumber } from "../format";
import {
  gamesText,
  gamesWord,
  PORTAL_SORT_LABEL,
  type PortalWords,
  portalAllText,
  portalCountText,
  portalInText,
  portalShowText,
  winsText,
} from "../labels";
import { SPORTS } from "../params";
import { type ResultPart, resultParts } from "../result-parts";
import { searchKey } from "../search-key";
import { latestSquadBand } from "../season/squad-photo";
import { type Years, yearsOf } from "../years";
import {
  filterText,
  type PortalAddress,
  type PortalFilters,
  type PortalSort,
  portalAddress,
  portalFields,
  SHOWN_STEP,
  SORTS,
} from "./address";
import type { FilterGroup, FilterPanelModel } from "./filter-panel";
import { FILTERS, type FilterValues, filterLabel, NO_FILTERS } from "./filters";
import type { PortalFilter } from "./rules";

/** What one portal is, beside its rows. */
export type Portal<Row extends GamesRow> = {
  path: string;
  words: PortalWords;
  /** Where a card leads; null: nowhere yet. */
  hrefOf: (sport: Sport, row: Row) => string | null;
  /** The card's place: a country, a city. */
  placeOf: (row: Row) => string | null;
  /** The card's second line; null for none. */
  detailsOf: (row: Row) => string | null;
  /** The filters it has, in the panel's order. */
  filters: readonly PortalFilter<Row>[];
};

/** The rows of each branch, most games first, as the API lists them. */
export type PortalLists<Row extends GamesRow> = Readonly<Record<Sport, readonly Row[]>>;

export type PortalCardModel = {
  id: number;
  name: string;
  href: string | null;
  place: string | null;
  details: string | null;
  years: Years;
  games: string;
  gamesWord: string;
  parts: ResultPart[];
  /** Games with no known result: the bar's empty track. */
  unknown: number;
  record: string[];
};

export type PortalModel = {
  sport: Sport;
  words: PortalWords;
  slides: BannerSlide[];
  branchHrefs: Readonly<Record<Sport, string>>;
  /** "221 יריבות": the branch's, whatever is chosen. */
  total: string;
  panel: FilterPanelModel;
  /** The orders, the usual one's value "". */
  sorts: { value: string; label: string }[];
  /** "38 יריבות", "לא נמצאו יריבות". */
  found: string;
  /** What is chosen, the search too; pressing one lets go of it. */
  chips: { key: string; label: string; href: string }[];
  cards: PortalCardModel[];
  /** The next press: its address, the card the focus moves to and how many are left. */
  more: { href: string; focusId: number; left: string } | null;
  /** A draw, or a game with no known result, is on screen: its colour needs a word. */
  draws: boolean;
  unknown: boolean;
};

/** A win percentage says something from this many games on. */
const PERCENT_GAMES = 5;

const hebrew = new Intl.Collator("he");

type Chosen = FilterValues & { q: string };

const NOTHING: Chosen = { q: "", ...NO_FILTERS };

function select<Row extends GamesRow>(
  { filters }: Portal<Row>,
  rows: readonly Row[],
  chosen: Chosen,
): Row[] {
  const key = searchKey(chosen.q);
  return rows.filter(
    (row) => row.search.includes(key) && filters.every((filter) => filter.passes(row, chosen)),
  );
}

/** Of the games with a known result; one met too few times comes after all the others. */
function percent({ record }: GamesRow): number {
  const known = record.games - record.no_result;
  return known < PERCENT_GAMES ? -1 : record.wins / known;
}

const COMPARE: Record<PortalSort, (a: GamesRow, b: GamesRow) => number> = {
  games: () => 0, // the tie rule below is the whole order
  name: (a, b) => hebrew.compare(a.name, b.name),
  last: (a, b) => b.last_game.localeCompare(a.last_game),
  percent: (a, b) => percent(b) - percent(a),
};

function sorted<Row extends GamesRow>(rows: readonly Row[], sort: PortalSort): Row[] {
  const compare = COMPARE[sort];
  return rows.toSorted(
    (a, b) => compare(a, b) || b.record.games - a.record.games || hebrew.compare(a.name, b.name),
  );
}

/** The filters without what the portal or the branch does not have. */
function fitting<Row extends GamesRow, F extends Chosen>(
  portal: Portal<Row>,
  asked: F,
  rows: readonly Row[],
): F {
  const known = portal.filters.filter(({ name, choices }) =>
    choices(rows).some((choice) => choice[name] === asked[name]),
  );
  return {
    ...asked,
    ...NO_FILTERS,
    ...Object.fromEntries(known.map(({ name }) => [name, asked[name]])),
  };
}

function slideOf<Row extends GamesRow>(
  { path, words }: Portal<Row>,
  sport: Sport,
  rows: readonly Row[],
): BannerSlide[] {
  const [most] = rows;
  if (most === undefined) return [];
  return [
    {
      key: sport,
      title: portalInText(words, rows.length, sport),
      text: `${words.most}${most.name}: ${gamesText(most.record.games)}, ${winsText(most.record.wins)}.`,
      button: portalAllText(words, sport),
      href: `${portalAddress(path, { sport })}#results`,
      photo: latestSquadBand(sport),
      credit: null,
    },
  ];
}

function cardOf<Row extends GamesRow>(
  portal: Portal<Row>,
  sport: Sport,
  row: Row,
): PortalCardModel {
  const { record } = row;
  const { parts, words } = resultParts(record);
  return {
    id: row.id,
    name: row.name,
    href: portal.hrefOf(sport, row),
    place: portal.placeOf(row),
    details: portal.detailsOf(row),
    years: rowYears(row),
    games: formatNumber(record.games),
    gamesWord: gamesWord(record.games),
    parts,
    unknown: record.no_result,
    record: words,
  };
}

/** "1962–2026": from the first game to the last. */
const rowYears = (row: GamesRow): Years =>
  yearsOf(row.first_year, Number(row.last_game.slice(0, 4)), false);

/** The panel's groups. An option's number is what it would leave with the other filters as they are. */
function groupsOf<Row extends GamesRow>(
  portal: Portal<Row>,
  rows: readonly Row[],
  filters: PortalFilters,
): FilterGroup[] {
  return portal.filters.flatMap((filter): FilterGroup[] => {
    const { name, look } = filter;
    const choices = filter.choices(rows).map((choice) => ({
      choice,
      value: filterText(name, choice),
      label: filterLabel(name, choice, portal.words),
      left: select(portal, rows, { ...filters, ...choice }).length,
      current: filters[name] === choice[name],
    }));
    const { title } = FILTERS[name];
    if (look === "list") {
      // One choice is no choice. A list shows only what leaves something, and what is chosen.
      if (choices.length < 2) return [];
      const listed = choices.filter(({ left, current }) => left > 0 || current);
      const options = listed.map(({ value, label, left, current }) => ({
        value,
        label,
        count: formatNumber(left),
        current,
      }));
      return [{ key: name, label: title, look, options }];
    }
    // One tile is no choice either.
    if (look === "tiles" && choices.length < 2) return [];
    const options = choices.map(({ choice, value, label, left, current }) => ({
      value,
      label,
      count: formatNumber(left),
      href: portalAddress(portal.path, {
        ...filters,
        ...(current ? { [name]: null } : choice),
        show: SHOWN_STEP,
      }),
      current,
      empty: left === 0 && !current,
    }));
    return [{ key: name, label: title, look, options }];
  });
}

/** What is chosen, the search first: each with its words and the address without it. */
function chipsOf<Row extends GamesRow>(
  { path, words, filters }: Portal<Row>,
  chosen: PortalFilters,
): PortalModel["chips"] {
  const without = (change: Partial<Chosen>) =>
    portalAddress(path, { ...chosen, ...change, show: SHOWN_STEP });
  const on = filters.filter(({ name }) => chosen[name] !== null);
  return [
    ...(chosen.q === "" ? [] : [{ key: "q", label: `"${chosen.q}"`, href: without({ q: "" }) }]),
    ...on.map(({ name }) => ({
      key: name,
      label: filterLabel(name, chosen, words),
      href: without({ [name]: null }),
    })),
  ];
}

export function portalModel<Row extends GamesRow>(
  portal: Portal<Row>,
  asked: PortalFilters,
  lists: PortalLists<Row>,
): PortalModel {
  const { path, words } = portal;
  const { sport, sort } = asked;
  const address = (to: PortalAddress) => portalAddress(path, to);
  const rows = lists[sport];
  const filters = fitting(portal, asked, rows);
  const found = sorted(select(portal, rows, filters), sort);
  const shown = found.slice(0, filters.show);
  const cards = shown.map((row) => cardOf(portal, sport, row));
  const next = found[shown.length];
  const chips = chipsOf(portal, filters);
  return {
    sport,
    words,
    // The open branch's slide comes first.
    slides: [sport, ...SPORTS.filter((branch) => branch !== sport)].flatMap((branch) =>
      slideOf(portal, branch, lists[branch]),
    ),
    // The filters go along to a branch where they leave something.
    branchHrefs: Object.fromEntries(
      SPORTS.map((branch) => {
        const own = lists[branch];
        const kept = fitting(portal, filters, own);
        const left = select(portal, own, kept).length > 0 ? kept : NOTHING;
        return [branch, address({ ...left, sport: branch, sort })];
      }),
    ) as Record<Sport, string>,
    total: portalCountText(words, rows.length),
    panel: {
      path,
      fields: portalFields(filters),
      searchLabel: words.search,
      groups: groupsOf(portal, rows, filters),
      on: chips.filter(({ key }) => key !== "q").length,
      clearHref: chips.length === 0 ? null : address({ sport, sort }),
      done: portalShowText(words, found.length),
    },
    sorts: SORTS.map((value) => ({
      value: portalFields({ sort: value }).sort ?? "",
      label: PORTAL_SORT_LABEL[value],
    })),
    found: portalCountText(words, found.length),
    chips,
    cards,
    more:
      next === undefined
        ? null
        : {
            href: address({ ...filters, show: filters.show + SHOWN_STEP }),
            focusId: next.id,
            left: formatNumber(found.length - shown.length),
          },
    draws: cards.some((card) => card.parts.some((part) => part.key === "draw")),
    unknown: cards.some((card) => card.unknown > 0),
  };
}
