// What the opponent page shows (T19), as data: one view per name of the club, the games as slim
// rows of strings. The browser gets this, never the raw answer. Pure, so the page and the tests
// share it. Strings only, no `Date`.
import type { GameSummary, OpponentPage, OpponentView, SeasonRecord, Sport } from "../api/types";
import { type CollectItems, collectItems } from "../collect";
import type { CrumbItem } from "../crumbs";
import { formatNumber, percent } from "../format";
import { type GameCardModel, gameCardModel } from "../game-card";
import { competitionKey, placeKey, type RowKey } from "../games-list/choice";
import { type GameRowModel, gameRow } from "../games-list/rows";
import {
  ALL_NAMES_LABEL,
  gamesWord,
  MEMORY_LABEL,
  noResultText,
  OPPONENTS_WORDS,
  PLACE_LABEL,
  SCORED_LABEL,
  SPORT_LABEL,
  TOTAL_ROW_LABEL,
  WIN_PERCENT_LABEL,
} from "../labels";
import { type LeadersModel, leadersModel } from "../leaders";
import { links } from "../routes";

/** Starts the ids of the leaders' panels (`leaders-v0-all`). */
export const LEADERS_PREFIX = "leaders";

export type BalanceCells = {
  games: string;
  wins: string;
  draws: string;
  losses: string;
  scored: string;
  percent: string;
};

export type BalanceRow = {
  key: RowKey;
  label: string;
  cells: BalanceCells;
};

export type Fact = { label: string; value: string };
export type MemoryCard = { key: string; title: string; card: GameCardModel };

/** One name of the club, or all of them. */
export type ViewModel = {
  /** "all", or the name. */
  key: string;
  /** null: every name. */
  name: string | null;
  label: string;
  count: number;
  /** The word under the number in the yellow box. */
  word: string;
  facts: Fact[];
  competitions: BalanceRow[];
  places: BalanceRow[];
  total: BalanceRow;
  /** "3 משחקים בלי תוצאה ידועה", or null when every game has a result. */
  noResult: string | null;
  /** null with 5 games or fewer, and a card is left out when the view has no such game. */
  memory: MemoryCard[] | null;
  /** Who played and scored most in this view's games; null when no list is recorded. Its ids
   * start with the view's own prefix, so a kept tab or opened rows never reach another name. */
  leaders: LeadersModel | null;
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

function cells(record: SeasonRecord): BalanceCells {
  return {
    games: formatNumber(record.games),
    wins: formatNumber(record.wins),
    draws: formatNumber(record.draws),
    losses: formatNumber(record.losses),
    scored: `${formatNumber(record.scored)}:${formatNumber(record.conceded)}`,
    percent: `${percent(record.wins, record.games)}%`,
  };
}

function facts(record: SeasonRecord, scoredLabel: string, hasDraw: boolean): Fact[] {
  return [
    { label: "ניצחונות", value: formatNumber(record.wins) },
    ...(hasDraw ? [{ label: "תיקו", value: formatNumber(record.draws) }] : []),
    { label: "הפסדים", value: formatNumber(record.losses) },
    {
      label: scoredLabel,
      value: `${formatNumber(record.scored)}:${formatNumber(record.conceded)}`,
    },
    { label: WIN_PERCENT_LABEL, value: `${percent(record.wins, record.games)}%` },
  ];
}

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
  scoredLabel: string,
  hasDraw: boolean,
): ViewModel {
  const card = (key: string, title: string, game: GameSummary | null): MemoryCard[] =>
    game === null ? [] : [{ key, title, card: gameCardModel(game, page.sport, true) }];
  const memory = view.memory;
  return {
    key: view.name ?? "all",
    name: view.name,
    label: view.name ?? ALL_NAMES_LABEL,
    count: view.record.games,
    word: gamesWord(view.record.games),
    facts: facts(view.record, scoredLabel, hasDraw),
    competitions: view.competitions.map((row) => ({
      key: competitionKey(row.id),
      label: row.name,
      cells: cells(row.record),
    })),
    places: view.places.map((row) => ({
      key: placeKey(row.place),
      label: PLACE_LABEL[row.place],
      cells: cells(row.record),
    })),
    total: { key: "total", label: TOTAL_ROW_LABEL, cells: cells(view.record) },
    noResult: view.record.no_result > 0 ? noResultText(view.record.no_result) : null,
    leaders: leadersModel(
      view.leaders,
      page.sport,
      `${LEADERS_PREFIX}-v${index}`,
      (kind, stat) => leaderListAddress(page, view.name, kind, stat),
      false, // the owner's choice (2026-12-28)
    ),
    memory:
      memory === null
        ? null
        : [
            ...card("win", MEMORY_LABEL.biggestWin, memory.biggest_win),
            ...card("loss", MEMORY_LABEL.biggestLoss, memory.biggest_loss),
            ...card("first", MEMORY_LABEL.first, memory.first),
            ...card("last", MEMORY_LABEL.last, memory.last),
          ],
  };
}

export function opponentModel(page: OpponentPage): OpponentModel {
  const sport = SPORT_LABEL[page.sport];
  const [all] = page.views;
  const hasDraw = page.sport === "football" || (all?.record.draws ?? 0) > 0;
  const scoredLabel = SCORED_LABEL[page.sport];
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
    hasDraw,
    scoredLabel,
    collect: collectItems(page.collectibles),
    views: page.views.map((view, index) => viewModel(view, index, page, scoredLabel, hasDraw)),
    games: page.games.map((game) => gameRow(game, page.sport)),
    gamesAddress:
      (all?.record.games ?? 0) > page.games.length
        ? `/api/sports/${page.sport}/opponents/${page.id}/games`
        : null,
    seasonsHref: links.sportsSeasons({ sport: page.sport }),
  };
}
