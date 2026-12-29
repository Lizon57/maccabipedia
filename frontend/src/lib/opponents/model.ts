// What the opponents portal draws (T58), from the three branches' lists: the filters with how many
// each would leave, the cards they pick and in which order. Pure.
import type { OpponentList, OpponentRow, Sport } from "../api/types";
import type { FilterGroup, FilterOption, FilterPanelModel } from "../filter-panel";
import { formatNumber } from "../format";
import {
  decadeText,
  gamesText,
  gamesWord,
  mostMetText,
  OPPONENTS_ABROAD,
  OPPONENTS_COUNTRY,
  OPPONENTS_DECADE,
  OPPONENTS_KIND,
  OPPONENTS_KIND_LABEL,
  OPPONENTS_RECORD,
  OPPONENTS_RECORD_LABEL,
  OPPONENTS_SEARCH,
  OPPONENTS_SORT_LABEL,
  OPPONENTS_THIS_SEASON,
  opponentsAllText,
  opponentsCountText,
  opponentsInText,
  opponentsShowText,
  winsText,
} from "../labels";
import { SPORTS } from "../params";
import { type ResultPart, resultParts } from "../result-parts";
import { opponentHref, paths } from "../routes";
import { searchKey } from "../search-key";
import { latestSquadBand } from "../season/squad-photo";
import { type Years, yearsOf } from "../years";
import {
  ABROAD,
  KINDS,
  OPPONENTS_PATH,
  type OpponentsFilters,
  type OpponentsKind,
  type OpponentsRecord,
  type OpponentsSort,
  opponentsFields,
  RECORDS,
  SHOWN_STEP,
  SORTS,
} from "./address";

/** The clubs of each branch, most games first, as the API lists them. */
export type OpponentLists = Readonly<Record<Sport, OpponentList>>;

export type OpponentsSlide = {
  key: string;
  title: string;
  text: string;
  button: string;
  href: string;
  photo: ReturnType<typeof latestSquadBand>;
  credit: null;
};

export type OpponentCardModel = {
  id: number;
  name: string;
  href: string | null;
  country: string | null;
  years: Years;
  games: string;
  gamesWord: string;
  parts: ResultPart[];
  /** Games with no known result: the bar's empty track. */
  unknown: number;
  record: string[];
};

export type OpponentsModel = {
  sport: Sport;
  slides: OpponentsSlide[];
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
  cards: OpponentCardModel[];
  /** The next press: its address, the card the focus moves to and how many are left. */
  more: { href: string; focusId: number; left: string } | null;
  /** A draw, or a game with no known result, is on screen: its colour needs a word. */
  draws: boolean;
  unknown: boolean;
};

const ISRAEL = "ישראל";
/** Under this share of clubs with a known country, the filter would hide most of them. */
const COUNTRIES_KNOWN = 0.6;
/** A win percentage says something from this many games on. */
const PERCENT_GAMES = 5;

const hebrew = new Intl.Collator("he");

const KIND_OF: Record<OpponentsKind, readonly OpponentRow["kinds"][number][]> = {
  league: ["league"],
  // the super cup and the Toto cup are cups too
  cups: ["cup", "other"],
  international: ["international"],
};

const RECORD_OF: Record<OpponentsRecord, (record: OpponentRow["record"]) => boolean> = {
  ahead: ({ wins, losses }) => wins > losses,
  behind: ({ wins, losses }) => wins < losses,
  even: ({ wins, losses }) => wins === losses,
  winless: ({ wins }) => wins === 0,
};

type Chosen = Pick<OpponentsFilters, "q" | "season" | "kind" | "country" | "record" | "decade">;
type FilterName = keyof Chosen;

const NOTHING: Chosen = {
  q: "",
  season: false,
  kind: null,
  country: null,
  record: null,
  decade: null,
};
const NAMES = Object.keys(NOTHING) as FilterName[];

const isOn = (filters: Chosen, name: FilterName): boolean => filters[name] !== NOTHING[name];

function matches(row: OpponentRow, filters: Chosen, key: string): boolean {
  const { season, kind, country, record, decade } = filters;
  if (key !== "" && !row.search.includes(key)) return false;
  if (season && !row.this_season) return false;
  if (kind !== null && !KIND_OF[kind].some((each) => row.kinds.includes(each))) return false;
  if (country === ABROAD && (row.country === null || row.country === ISRAEL)) return false;
  if (country !== null && country !== ABROAD && row.country !== country) return false;
  if (record !== null && !RECORD_OF[record](row.record)) return false;
  return decade === null || row.decades.includes(decade);
}

function select(rows: readonly OpponentRow[], filters: Chosen): OpponentRow[] {
  const key = searchKey(filters.q);
  return rows.filter((row) => matches(row, filters, key));
}

/** Of the games with a known result; a club met too few times comes after all the others. */
function percent({ record }: OpponentRow): number {
  const known = record.games - record.no_result;
  return known < PERCENT_GAMES ? -1 : record.wins / known;
}

const COMPARE: Record<OpponentsSort, (a: OpponentRow, b: OpponentRow) => number> = {
  games: () => 0, // the tie rule below is the whole order
  name: (a, b) => hebrew.compare(a.name, b.name),
  last: (a, b) => b.last_game.localeCompare(a.last_game),
  percent: (a, b) => percent(b) - percent(a),
};

function sorted(rows: readonly OpponentRow[], sort: OpponentsSort): OpponentRow[] {
  const compare = COMPARE[sort];
  return rows.toSorted(
    (a, b) => compare(a, b) || b.record.games - a.record.games || hebrew.compare(a.name, b.name),
  );
}

/** The countries of a branch by the alphabet; none when most of its clubs have no known one. */
function countriesOf(rows: readonly OpponentRow[]): string[] {
  const known = rows.flatMap((row) => row.country ?? []);
  if (known.length < rows.length * COUNTRIES_KNOWN) return [];
  return [...new Set(known)].sort(hebrew.compare);
}

const decadesOf = (rows: readonly OpponentRow[]): number[] =>
  [...new Set(rows.flatMap((row) => row.decades))].sort((a, b) => b - a);

/** The filters without a country or a decade the branch does not have. */
function fitting<F extends Chosen>(filters: F, rows: readonly OpponentRow[]): F {
  const countries = countriesOf(rows);
  const { country, decade } = filters;
  const abroad = country === ABROAD && countries.some((each) => each !== ISRAEL);
  return {
    ...filters,
    country: country !== null && (abroad || countries.includes(country)) ? country : null,
    decade: decade !== null && decadesOf(rows).includes(decade) ? decade : null,
  };
}

function slideOf(sport: Sport, rows: readonly OpponentRow[]): OpponentsSlide[] {
  const [most] = rows;
  if (most === undefined) return [];
  return [
    {
      key: sport,
      title: opponentsInText(rows.length, sport),
      text: `${mostMetText(most.name)}: ${gamesText(most.record.games)}, ${winsText(most.record.wins)}.`,
      button: opponentsAllText(sport),
      href: `${paths.opponents({ sport })}#results`,
      photo: latestSquadBand(sport),
      credit: null,
    },
  ];
}

function cardOf(sport: Sport, row: OpponentRow): OpponentCardModel {
  const { record } = row;
  const { parts, words } = resultParts(record);
  return {
    id: row.id,
    name: row.name,
    href: opponentHref(sport, row),
    country: row.country,
    years: yearsOf(row.first_year, Number(row.last_game.slice(0, 4)), false),
    games: formatNumber(record.games),
    gamesWord: gamesWord(record.games),
    parts,
    unknown: record.no_result,
    record: words,
  };
}

/** The panel's groups. An option's number is what it would leave with the other filters as they are. */
function groupsOf(rows: readonly OpponentRow[], filters: OpponentsFilters): FilterGroup[] {
  const count = (change: Partial<Chosen>) => select(rows, { ...filters, ...change }).length;
  const option = (
    name: FilterName,
    value: string,
    label: string,
    change: Partial<Chosen>,
  ): FilterOption => {
    const current = opponentsFields(filters)[name] === value;
    const left = count(change);
    const next = current ? { [name]: NOTHING[name] } : change;
    return {
      value,
      label,
      count: formatNumber(left),
      href: paths.opponents({ ...filters, ...next, show: SHOWN_STEP }),
      current,
      empty: left === 0 && !current,
    };
  };
  // A list shows only what leaves something, and what is chosen.
  const listed = (name: FilterName, entries: [string, string, Partial<Chosen>][]) =>
    entries.flatMap(([value, label, change]) => {
      const left = count(change);
      const current = opponentsFields(filters)[name] === value;
      return left > 0 || current ? [{ value, label: `${label} (${formatNumber(left)})` }] : [];
    });
  const countries = countriesOf(rows);
  const others = countries.filter((each) => each !== ISRAEL);
  return [
    {
      key: "season",
      label: null,
      look: "options",
      options: [option("season", "now", OPPONENTS_THIS_SEASON, { season: true })],
    },
    {
      key: "kind",
      label: OPPONENTS_KIND,
      look: "options",
      options: KINDS.map((kind) => option("kind", kind, OPPONENTS_KIND_LABEL[kind], { kind })),
    },
    ...(others.length === 0
      ? []
      : [
          {
            key: "country",
            label: OPPONENTS_COUNTRY,
            look: "list" as const,
            options: listed("country", [
              [ISRAEL, ISRAEL, { country: ISRAEL }],
              [ABROAD, OPPONENTS_ABROAD, { country: ABROAD }],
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
      label: OPPONENTS_RECORD,
      look: "options",
      options: RECORDS.map((record) =>
        option("record", record, OPPONENTS_RECORD_LABEL[record], { record }),
      ),
    },
    {
      key: "decade",
      label: OPPONENTS_DECADE,
      look: "list",
      options: listed(
        "decade",
        decadesOf(rows).map((decade) => [String(decade), decadeText(decade), { decade }]),
      ),
    },
  ];
}

/** What a chosen filter is called on its chip. */
function chipLabel(filters: Chosen, name: FilterName): string {
  const { q, kind, country, record, decade } = filters;
  const words: Record<FilterName, string> = {
    q: `"${q}"`,
    season: OPPONENTS_THIS_SEASON,
    kind: kind === null ? "" : OPPONENTS_KIND_LABEL[kind],
    country: country === ABROAD ? OPPONENTS_ABROAD : (country ?? ""),
    record: record === null ? "" : OPPONENTS_RECORD_LABEL[record],
    decade: decade === null ? "" : decadeText(decade),
  };
  return words[name];
}

export function opponentsModel(asked: OpponentsFilters, lists: OpponentLists): OpponentsModel {
  const { sport, sort } = asked;
  const rows = lists[sport].opponents;
  const filters = fitting(asked, rows);
  const found = sorted(select(rows, filters), sort);
  const shown = found.slice(0, filters.show);
  const cards = shown.map((row) => cardOf(sport, row));
  const next = found[shown.length];
  const chosen = NAMES.filter((name) => isOn(filters, name));
  return {
    sport,
    // The open branch's slide comes first.
    slides: [sport, ...SPORTS.filter((branch) => branch !== sport)].flatMap((branch) =>
      slideOf(branch, lists[branch].opponents),
    ),
    // The filters go along to a branch where they leave something.
    branchHrefs: Object.fromEntries(
      SPORTS.map((branch) => {
        const own = lists[branch].opponents;
        const kept = fitting(filters, own);
        const left = select(own, kept).length > 0 ? kept : NOTHING;
        return [branch, paths.opponents({ ...left, sport: branch, sort })];
      }),
    ) as Record<Sport, string>,
    total: opponentsCountText(rows.length),
    panel: {
      path: OPPONENTS_PATH,
      fields: opponentsFields(filters),
      searchLabel: OPPONENTS_SEARCH,
      groups: groupsOf(rows, filters),
      on: chosen.filter((name) => name !== "q").length,
      clearHref: chosen.length === 0 ? null : paths.opponents({ sport, sort }),
      done: opponentsShowText(found.length),
    },
    sorts: SORTS.map((value) => ({
      value: opponentsFields({ sort: value }).sort ?? "",
      label: OPPONENTS_SORT_LABEL[value],
    })),
    found: opponentsCountText(found.length),
    chips: chosen.map((name) => ({
      key: name,
      label: chipLabel(filters, name),
      href: paths.opponents({ ...filters, [name]: NOTHING[name], show: SHOWN_STEP }),
    })),
    cards,
    more:
      next === undefined
        ? null
        : {
            href: paths.opponents({ ...filters, show: filters.show + SHOWN_STEP }),
            focusId: next.id,
            left: formatNumber(found.length - shown.length),
          },
    draws: cards.some((card) => card.parts.some((part) => part.key === "draw")),
    unknown: cards.some((card) => card.unknown > 0),
  };
}
