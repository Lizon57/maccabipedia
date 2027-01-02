// The most titled players (T93) as data: the API's `PlayerTitles` into the rows of the one block the
// players portal and the trophy cabinets share. Pure.
import type { CupName, PlayerTitles, Sport } from "./api/types";
import type { Drop } from "./drop";
import { formatNumber } from "./format";
import { cupName, PLAYERS_NONE_TITLE, titlesWord, wonTitleText } from "./labels";
import {
  filtersKey,
  type LeaderFilters,
  NO_LEADER_FILTERS,
  titlesApiQuery,
} from "./player-filters";
import { links } from "./routes";
import { type Years, yearsOf } from "./years";

export type CupCountModel = { cup: CupName; name: string; count: string };

export type TitledRow = {
  id: number;
  name: string;
  href: string | null;
  years: Years;
  titles: string;
  /** "תואר" or "תארים", after the number. */
  word: string;
  cups: CupCountModel[];
};

export type TitledModel = {
  sport: Sport;
  /** The section's, and its heading's. */
  id: string;
  /** The key under which the block keeps its opened rows: another with every choice. */
  listKey: string;
  countText: string;
  /** The kinds of cup somebody has, for the drawings and the legend. */
  cups: { cup: CupName; name: string }[];
  /** The closed block's, the first one on the stage. */
  rows: TitledRow[];
  /** The API's address of everyone, asked when the block is opened; null when `rows` is everyone. */
  fullList: string | null;
  /** The filters under the bar; none: no row. */
  drops: Drop[];
  /** The address with nothing chosen; null when nothing is. */
  clearHref: string | null;
  /** "ניקוי" stands beside the drop-downs too: not where the page has one over them. */
  clearInRow: boolean;
  /** What the block says when the filters leave nobody. */
  empty: string;
};

export function titledRows(answer: PlayerTitles): TitledRow[] {
  return answer.players.map((player) => ({
    id: player.id,
    name: player.name,
    href: links.player(player.id),
    years: yearsOf(player.first_year, player.last_year, player.current),
    titles: formatNumber(player.titles),
    word: titlesWord(player.titles),
    cups: player.cups.map(({ cup, count }) => ({
      cup,
      name: cupName(answer.sport, cup, count),
      count: formatNumber(count),
    })),
  }));
}

/** The filters a page offers over the block, and the address that lets go of them all. */
export type TitledFilters = { drops: Drop[]; clearHref: string; clearInRow: boolean };

/** Null when nobody of the sport has a title: no block then. With a filter chosen the block stays,
 * and says that nobody was found. */
export function titledModel(
  answer: PlayerTitles,
  filters: LeaderFilters = NO_LEADER_FILTERS,
  offered?: TitledFilters,
): TitledModel | null {
  const { sport, count } = answer;
  const query = titlesApiQuery(filters);
  if (answer.players.length === 0 && query === "") return null;
  const rows = titledRows(answer);
  // "other" takes the super cup in.
  const cup = filters.cup ?? undefined;
  return {
    sport,
    id: `titled-${sport}`,
    listKey: `titled-${sport}${filtersKey(query)}`,
    countText: count === 0 ? "" : wonTitleText(count, cup),
    cups: answer.cups.map((kind) => ({ cup: kind, name: cupName(sport, kind) })),
    rows,
    fullList: count > rows.length ? `/api/sports/${sport}/players/titles/all${query}` : null,
    drops: offered?.drops ?? [],
    clearHref: query === "" ? null : (offered?.clearHref ?? null),
    clearInRow: offered?.clearInRow ?? false,
    empty: PLAYERS_NONE_TITLE,
  };
}
