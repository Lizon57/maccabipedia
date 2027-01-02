// What a portal with a filter panel draws (opponents T58, venues T146), from the three branches'
// lists: the filters with how many each would leave, the tiles they pick and in which order. Each
// portal says only what differs (`Portal`). Pure.
import type { GamesRow, Sport } from "../api/types";
import type { BannerSlide } from "../banner-slide";
import { formatNumber } from "../format";
import {
  gamesText,
  PORTAL_NOW_TILE,
  PORTAL_SORT_LABEL,
  type PortalWords,
  portalAllText,
  portalCountText,
  portalInText,
  portalShowText,
  winsText,
} from "../labels";
import { type TileKind, tileLook } from "../page-features";
import { SPORTS } from "../params";
import { latestSquadBand } from "../season/squad-photo";
import type { TileLook, TileModel } from "../tile";
import {
  type PortalAddress,
  type PortalFilters,
  type PortalSort,
  portalAddress,
  portalFields,
  SHOWN_STEP,
  SORTS,
} from "./address";
import { type ChoiceWords, chipsOf, fitting, groupsOf, pick, searched } from "./choose";
import type { FilterPanelModel } from "./filter-panel";
import { FILTERS, type FilterValues, filterLabel, NO_FILTERS } from "./filters";
import { MORE_FILTERS, OPEN_FILTERS, PORTAL_FILTERS } from "./rules";
import { gamesTile } from "./tile";

/** What one portal is, beside its rows. */
export type Portal<Row extends GamesRow> = {
  path: string;
  words: PortalWords;
  /** Where a tile leads; null: nowhere yet. */
  hrefOf: (sport: Sport, row: Row) => string | null;
  /** The tile's place: a country, a city. */
  placeOf: (row: Row) => string | null;
  /** Its entry in `page-features.json`, which names its tiles' look. */
  kind: Exclude<TileKind, "songs" | "competitions">;
};

/** The rows of each branch, most games first, as the API lists them. */
export type PortalLists<Row extends GamesRow> = Readonly<Record<Sport, readonly Row[]>>;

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
  look: TileLook;
  tiles: TileModel[];
  /** The next press: its address, the tile the focus moves to and how many are left. */
  more: { href: string; focusId: number; left: string } | null;
};

/** A win percentage says something from this many games on. */
const PERCENT_GAMES = 5;

const hebrew = new Intl.Collator("he");

type Chosen = FilterValues & { q: string };

const NOTHING: Chosen = { q: "", ...NO_FILTERS };

function select<Row extends GamesRow>(rows: readonly Row[], chosen: Chosen): Row[] {
  return pick<Row, FilterValues>(PORTAL_FILTERS, searched(rows, chosen.q), chosen);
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

function choiceWords(words: PortalWords): ChoiceWords<FilterValues> {
  return {
    title: (name) => FILTERS[name].title,
    label: (name, values) => filterLabel(name, values, words),
    short: (value) => (value === "now" ? PORTAL_NOW_TILE : undefined),
  };
}

export function portalModel<Row extends GamesRow>(
  portal: Portal<Row>,
  asked: PortalFilters,
  lists: PortalLists<Row>,
  look: TileLook = tileLook(portal.kind),
): PortalModel {
  const { path, words } = portal;
  const { sport, sort } = asked;
  const address = (to: PortalAddress) => portalAddress(path, to);
  const rows = lists[sport];
  const filters = fitting(PORTAL_FILTERS, rows, asked);
  const found = sorted(select(rows, filters), sort);
  const shown = found.slice(0, filters.show);
  const tiles = shown.map((row) =>
    gamesTile(row, sport, portal.placeOf(row), portal.hrefOf(sport, row), look),
  );
  const next = found[shown.length];
  const named = choiceWords(words);
  const chips = chipsOf(PORTAL_FILTERS, filters, named.label, (change) =>
    address({ ...filters, ...change, show: SHOWN_STEP }),
  );
  const groups = (drawn: typeof PORTAL_FILTERS) =>
    groupsOf(
      drawn,
      rows,
      filters,
      (choice) => select(rows, { ...filters, ...choice }).length,
      named,
    );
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
        const kept = fitting(PORTAL_FILTERS, own, filters);
        const left = select(own, kept).length > 0 ? kept : NOTHING;
        return [branch, address({ ...left, sport: branch, sort })];
      }),
    ) as Record<Sport, string>,
    total: portalCountText(words, rows.length),
    panel: {
      path,
      fields: portalFields(filters),
      searchLabel: words.search,
      groups: groups(OPEN_FILTERS),
      more: groups(MORE_FILTERS),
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
    look,
    tiles,
    more:
      next === undefined
        ? null
        : {
            href: address({ ...filters, show: filters.show + SHOWN_STEP }),
            focusId: next.id,
            left: formatNumber(found.length - shown.length),
          },
  };
}
