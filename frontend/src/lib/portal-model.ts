// What a portal with a filter panel draws (opponents T58, venues T146), from the three branches'
// lists: the filters with how many each would leave, the cards they pick and in which order. Each
// portal says only what differs (`Portal`). Pure.
import type { GamesRow, Sport } from "./api/types";
import type { FilterGroup, FilterOption, FilterPanelModel } from "./filter-panel";
import { formatNumber } from "./format";
import {
  decadeText,
  gamesText,
  gamesWord,
  PORTAL_ABROAD,
  PORTAL_COUNTRY,
  PORTAL_DECADE,
  PORTAL_KIND,
  PORTAL_KIND_LABEL,
  PORTAL_PLACE,
  PORTAL_PLACE_LABEL,
  PORTAL_RECORD,
  PORTAL_RECORD_LABEL,
  PORTAL_SORT_LABEL,
  type PortalWords,
  portalAllText,
  portalCountText,
  portalInText,
  portalShowText,
  winsText,
} from "./labels";
import { SPORTS } from "./params";
import {
  ABROAD,
  KINDS,
  PLACES,
  type PortalAddress,
  type PortalFilters,
  type PortalKind,
  type PortalPlace,
  type PortalRecord,
  type PortalSort,
  portalAddress,
  portalFields,
  RECORDS,
  SHOWN_STEP,
  SORTS,
} from "./portal-address";
import { type ResultPart, resultParts } from "./result-parts";
import { searchKey } from "./search-key";
import { latestSquadBand } from "./season/squad-photo";
import { type Years, yearsOf } from "./years";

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
  /** What Maccabi played there; null: the portal has no such filter. */
  playedOf: ((row: Row) => readonly PortalPlace[]) | null;
};

/** The rows of each branch, most games first, as the API lists them. */
export type PortalLists<Row extends GamesRow> = Readonly<Record<Sport, readonly Row[]>>;

export type PortalSlide = {
  key: string;
  title: string;
  text: string;
  button: string;
  href: string;
  photo: ReturnType<typeof latestSquadBand>;
  credit: null;
};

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
  slides: PortalSlide[];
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

const ISRAEL = "ישראל";
/** Under this share of rows with a known country, the filter would hide most of them. */
const COUNTRIES_KNOWN = 0.6;
/** A win percentage says something from this many games on. */
const PERCENT_GAMES = 5;

const hebrew = new Intl.Collator("he");

const KIND_OF: Record<PortalKind, readonly GamesRow["kinds"][number][]> = {
  league: ["league"],
  // the super cup and the Toto cup are cups too
  cups: ["cup", "other"],
  international: ["international"],
};

const RECORD_OF: Record<PortalRecord, (record: GamesRow["record"]) => boolean> = {
  ahead: ({ wins, losses }) => wins > losses,
  behind: ({ wins, losses }) => wins < losses,
  even: ({ wins, losses }) => wins === losses,
  winless: ({ wins }) => wins === 0,
};

type Chosen = Omit<PortalFilters, "sport" | "sort" | "show">;
type FilterName = keyof Chosen;

const NOTHING: Chosen = {
  q: "",
  season: false,
  place: null,
  kind: null,
  country: null,
  record: null,
  decade: null,
};
const NAMES = Object.keys(NOTHING) as FilterName[];

const isOn = (filters: Chosen, name: FilterName): boolean => filters[name] !== NOTHING[name];

/** The rules every portal has; the place is the portal's own. */
function matches(row: GamesRow, filters: Chosen, key: string): boolean {
  const { season, kind, country, record, decade } = filters;
  if (key !== "" && !row.search.includes(key)) return false;
  if (season && !row.this_season) return false;
  if (kind !== null && !KIND_OF[kind].some((each) => row.kinds.includes(each))) return false;
  if (country === ABROAD && (row.country === null || row.country === ISRAEL)) return false;
  if (country !== null && country !== ABROAD && row.country !== country) return false;
  if (record !== null && !RECORD_OF[record](row.record)) return false;
  return decade === null || row.decades.includes(decade);
}

function select<Row extends GamesRow>(
  { playedOf }: Portal<Row>,
  rows: readonly Row[],
  filters: Chosen,
): Row[] {
  const { q, place } = filters;
  const key = searchKey(q);
  return rows.filter(
    (row) =>
      matches(row, filters, key) && (place === null || (playedOf?.(row).includes(place) ?? true)),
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

/** The countries of a branch by the alphabet; none when most of its rows have no known one. */
function countriesOf(rows: readonly GamesRow[]): string[] {
  const known = rows.flatMap((row) => row.country ?? []);
  if (known.length < rows.length * COUNTRIES_KNOWN) return [];
  return [...new Set(known)].sort(hebrew.compare);
}

const decadesOf = (rows: readonly GamesRow[]): number[] =>
  [...new Set(rows.flatMap((row) => row.decades))].sort((a, b) => b - a);

/** The filters without what the portal or the branch does not have. */
function fitting<Row extends GamesRow, F extends Chosen>(
  portal: Portal<Row>,
  filters: F,
  rows: readonly Row[],
): F {
  const countries = countriesOf(rows);
  const { country, decade, place } = filters;
  const abroad = country === ABROAD && countries.some((each) => each !== ISRAEL);
  return {
    ...filters,
    place: portal.playedOf === null ? null : place,
    country: country !== null && (abroad || countries.includes(country)) ? country : null,
    decade: decade !== null && decadesOf(rows).includes(decade) ? decade : null,
  };
}

function slideOf<Row extends GamesRow>(
  { path, words }: Portal<Row>,
  sport: Sport,
  rows: readonly Row[],
): PortalSlide[] {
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
export const rowYears = (row: GamesRow): Years =>
  yearsOf(row.first_year, Number(row.last_game.slice(0, 4)), false);

/** The panel's groups. An option's number is what it would leave with the other filters as they are. */
function groupsOf<Row extends GamesRow>(
  portal: Portal<Row>,
  rows: readonly Row[],
  filters: PortalFilters,
): FilterGroup[] {
  const count = (change: Partial<Chosen>) => select(portal, rows, { ...filters, ...change }).length;
  const option = (
    name: FilterName,
    value: string,
    label: string,
    change: Partial<Chosen>,
  ): FilterOption => {
    const current = portalFields(filters)[name] === value;
    const left = count(change);
    const next = current ? { [name]: NOTHING[name] } : change;
    return {
      value,
      label,
      count: formatNumber(left),
      href: portalAddress(portal.path, { ...filters, ...next, show: SHOWN_STEP }),
      current,
      empty: left === 0 && !current,
    };
  };
  // A list shows only what leaves something, and what is chosen.
  const listed = (name: FilterName, entries: [string, string, Partial<Chosen>][]) =>
    entries.flatMap(([value, label, change]) => {
      const left = count(change);
      const current = portalFields(filters)[name] === value;
      return left > 0 || current ? [{ value, label: `${label} (${formatNumber(left)})` }] : [];
    });
  const countries = countriesOf(rows);
  const others = countries.filter((each) => each !== ISRAEL);
  return [
    {
      key: "season",
      label: null,
      look: "options",
      options: [option("season", "now", portal.words.thisSeason, { season: true })],
    },
    ...(portal.playedOf === null
      ? []
      : [
          {
            key: "place",
            label: PORTAL_PLACE,
            look: "options" as const,
            options: PLACES.map((place) =>
              option("place", place, PORTAL_PLACE_LABEL[place], { place }),
            ),
          },
        ]),
    {
      key: "kind",
      label: PORTAL_KIND,
      look: "options",
      options: KINDS.map((kind) => option("kind", kind, PORTAL_KIND_LABEL[kind], { kind })),
    },
    ...(others.length === 0
      ? []
      : [
          {
            key: "country",
            label: PORTAL_COUNTRY,
            look: "list" as const,
            options: listed("country", [
              [ISRAEL, ISRAEL, { country: ISRAEL }],
              [ABROAD, PORTAL_ABROAD, { country: ABROAD }],
              ...others.map((country): [string, string, Partial<Chosen>] => [
                country,
                country,
                { country },
              ]),
            ]),
          },
        ]),
    {
      key: "record",
      label: PORTAL_RECORD,
      look: "options",
      options: RECORDS.map((record) =>
        option("record", record, PORTAL_RECORD_LABEL[record], { record }),
      ),
    },
    {
      key: "decade",
      label: PORTAL_DECADE,
      look: "list",
      options: listed(
        "decade",
        decadesOf(rows).map((decade) => [String(decade), decadeText(decade), { decade }]),
      ),
    },
  ];
}

/** What a chosen filter is called on its chip. */
function chipLabel(portal: PortalWords, filters: Chosen, name: FilterName): string {
  const { q, place, kind, country, record, decade } = filters;
  const words: Record<FilterName, string> = {
    q: `"${q}"`,
    season: portal.thisSeason,
    place: place === null ? "" : PORTAL_PLACE_LABEL[place],
    kind: kind === null ? "" : PORTAL_KIND_LABEL[kind],
    country: country === ABROAD ? PORTAL_ABROAD : (country ?? ""),
    record: record === null ? "" : PORTAL_RECORD_LABEL[record],
    decade: decade === null ? "" : decadeText(decade),
  };
  return words[name];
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
  const chosen = NAMES.filter((name) => isOn(filters, name));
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
      on: chosen.filter((name) => name !== "q").length,
      clearHref: chosen.length === 0 ? null : address({ sport, sort }),
      done: portalShowText(words, found.length),
    },
    sorts: SORTS.map((value) => ({
      value: portalFields({ sort: value }).sort ?? "",
      label: PORTAL_SORT_LABEL[value],
    })),
    found: portalCountText(words, found.length),
    chips: chosen.map((name) => ({
      key: name,
      label: chipLabel(words, filters, name),
      href: address({ ...filters, [name]: NOTHING[name], show: SHOWN_STEP }),
    })),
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
