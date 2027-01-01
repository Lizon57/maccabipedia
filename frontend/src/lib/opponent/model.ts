// What the opponent page shows (T19), as data: one view per name of the club, the games as slim
// rows of strings. The browser gets this, never the raw answer. Pure, so the page and the tests
// share it. Strings only, no `Date`.
import type { OpponentPage, OpponentView, Sport } from "../api/types";
import { type CollectItems, collectItems } from "../collect";
import type { CrumbItem } from "../crumbs";
import { type GameRowModel, gameRow } from "../games-list/rows";
import { ALL_NAMES_LABEL, MEMORY_LABEL, OPPONENTS_WORDS, SPORT_LABEL } from "../labels";
import {
  type BalanceCells,
  type BalanceRow,
  type Fact,
  type MemoryCard,
  type RecordColumns,
  type RecordViewModel,
  recordColumns,
  recordView,
} from "../record-page/model";
import { links } from "../routes";

/** Starts the ids of the leaders' panels (`leaders-v0-all`). */
export const LEADERS_PREFIX = "leaders";

export type { BalanceCells, BalanceRow, Fact, MemoryCard };

/** One name of the club, or all of them. */
export type ViewModel = RecordViewModel & {
  /** null: every name. */
  name: string | null;
  label: string;
};

export type OpponentModel = {
  sport: Sport;
  h1: string;
  pageTitle: string;
  breadcrumb: CrumbItem[];
  /** null: no country known, no line. */
  country: string | null;
  /** Several names: the toggle and the "name" column show. */
  hasNames: boolean;
  /** The "תיקו" column and fact: always in football, else only for a club with a draw. */
  hasDraw: boolean;
  scoredLabel: string;
  /** The tiles' numbers (T57): a group with none is left out. */
  collect: CollectItems;
  views: ViewModel[];
  /** The newest games of each view, newest first. */
  games: GameRowModel[];
  /** Where the browser asks for every game; null: `games` has them all. */
  gamesAddress: string | null;
  /** The branch's seasons, where the rest of the games are without scripts. */
  seasonsHref: string | null;
};

/** Where the browser asks for everyone of a list the page sends only the first rows of (T97). */
function leaderListAddress(
  page: OpponentPage,
  name: string | null,
  kind: string,
  stat: string,
): string {
  const query = name === null ? "" : `?name=${encodeURIComponent(name)}`;
  return `/api/sports/${page.sport}/opponents/${page.id}/leaders/${kind}/${stat}${query}`;
}

function viewModel(
  view: OpponentView,
  index: number,
  page: OpponentPage,
  columns: RecordColumns,
): ViewModel {
  return {
    ...recordView(view, {
      sport: page.sport,
      key: view.name ?? "all",
      columns,
      memoryLabels: MEMORY_LABEL,
      leadersPrefix: `${LEADERS_PREFIX}-v${index}`,
      leaderListAddress: (kind, stat) => leaderListAddress(page, view.name, kind, stat),
      // The search knows the club, not one of its names.
      search: view.name === null ? { sport: page.sport, opponent: String(page.id) } : null,
    }),
    name: view.name,
    label: view.name ?? ALL_NAMES_LABEL,
  };
}

export function opponentModel(page: OpponentPage): OpponentModel {
  const sport = SPORT_LABEL[page.sport];
  const [all] = page.views;
  const columns = recordColumns(page.sport, all?.record.draws ?? 0);
  return {
    sport: page.sport,
    h1: page.name,
    pageTitle: `${page.name} · ${sport}`,
    breadcrumb: [
      { key: "sport", label: sport, href: links.sport(page.sport) },
      {
        key: "opponents",
        label: OPPONENTS_WORDS.title,
        href: links.opponents({ sport: page.sport }),
      },
      { key: "name", label: page.name, href: null, plain: true, phoneHidden: false },
    ],
    country: page.country,
    hasNames: page.views.length > 1,
    ...columns,
    collect: collectItems(page.collectibles, { sport: page.sport, opponent: page.id }),
    views: page.views.map((view, index) => viewModel(view, index, page, columns)),
    games: page.games.map((game) => gameRow(game, page.sport)),
    gamesAddress:
      (all?.record.games ?? 0) > page.games.length
        ? `/api/sports/${page.sport}/opponents/${page.id}/games`
        : null,
    seasonsHref: links.sportsSeasons({ sport: page.sport }),
  };
}
