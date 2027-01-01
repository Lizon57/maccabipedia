// What a page of one thing's games shows of them (a club's, T19; a place's, T148), as data: the
// record table, the games to remember and the leaders. Pure, strings only, so the browser gets it.
import type { GameSummary, LeaderKindName, LeaderStatName, RecordView, Sport } from "../api/types";
import { formatNumber, percent } from "../format";
import { type GameCardModel, gameCardModel } from "../game-card";
import { competitionKey, placeKey, type RowKey } from "../games-list/choice";
import type { GameRowModel } from "../games-list/rows";
import type { GamesAddress } from "../games-search/address";
import {
  gamesWord,
  noResultText,
  ONE_GAME_LABEL,
  PLACE_LABEL,
  SCORED_LABEL,
  TOTAL_ROW_LABEL,
  WIN_PERCENT_LABEL,
} from "../labels";
import { type LeadersModel, leadersModel } from "../leaders";
import { type ResultLinks, resultLinks } from "../result-links";

/** The balance table's first column when its rows are places only (a competition's page). */
export const PLACES_HEAD = "איפה";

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

/** `score`: said beside the value, left to right. `href`: the games the value counts. */
export type Fact = { label: string; value: string; score?: string; href?: string | null };
export type MemoryCard = { key: string; title: string; card: GameCardModel };
export type MemoryLabels = { biggestWin: string; biggestLoss: string; first: string; last: string };

/** The ids of the headings the shared sections set, and the contents list links to. */
export type RecordIds = { leaders: string; balance: string; memory: string; games: string };

export type RecordViewModel = {
  /** Unique on the page: the blocks that start again with another view are keyed by it. */
  key: string;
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
  /** Who played and scored most in these games; null when no list is recorded. */
  leaders: LeadersModel | null;
};

/** The record table's columns that differ by sport and page. */
export type RecordColumns = {
  /** The "תיקו" column and fact: always in football, else only with a draw. */
  hasDraw: boolean;
  scoredLabel: string;
};

export function recordColumns(sport: Sport, draws: number): RecordColumns {
  return { hasDraw: sport === "football" || draws > 0, scoredLabel: SCORED_LABEL[sport] };
}

/** What the shared sections need of their page, whatever is chosen. */
export type RecordPage = RecordColumns & {
  sport: Sport;
  ids: RecordIds;
  /** The first games, newest first. */
  firstGames: GameRowModel[];
  /** Where the browser asks for every game; null: `firstGames` has them all. */
  gamesAddress: string | null;
  seasonsHref: string | null;
};

function cells(record: RecordView["record"]): BalanceCells {
  return {
    games: formatNumber(record.games),
    wins: formatNumber(record.wins),
    draws: formatNumber(record.draws),
    losses: formatNumber(record.losses),
    scored: `${formatNumber(record.scored)}:${formatNumber(record.conceded)}`,
    percent: `${percent(record.wins, record.games)}%`,
  };
}

function facts(
  record: RecordView["record"],
  { scoredLabel, hasDraw }: RecordColumns,
  to: ResultLinks,
): Fact[] {
  return [
    { label: "ניצחונות", value: formatNumber(record.wins), href: to.wins },
    ...(hasDraw ? [{ label: "תיקו", value: formatNumber(record.draws), href: to.draws }] : []),
    { label: "הפסדים", value: formatNumber(record.losses), href: to.losses },
    {
      label: scoredLabel,
      value: `${formatNumber(record.scored)}:${formatNumber(record.conceded)}`,
    },
    { label: WIN_PERCENT_LABEL, value: `${percent(record.wins, record.games)}%` },
  ];
}

/** The one fact of a place or competition of one game: its result, "–" when it is not known. */
export function oneGameFact(game: GameSummary | undefined, row: GameRowModel | undefined): Fact {
  if (game === undefined || row === undefined || game.result === null) {
    return { label: ONE_GAME_LABEL, value: "–" };
  }
  return { label: ONE_GAME_LABEL, value: row.words, ...(game.score && { score: row.score }) };
}

export function recordView(
  view: RecordView,
  {
    sport,
    key,
    columns,
    memoryLabels,
    leadersPrefix,
    leaderListAddress,
    search,
  }: {
    sport: Sport;
    key: string;
    columns: RecordColumns;
    memoryLabels: MemoryLabels;
    /** Starts the ids of the leaders' panels. */
    leadersPrefix: string;
    /** Where the browser asks for everyone of a list the page sends only the first rows of (T97). */
    leaderListAddress: (kind: LeaderKindName, stat: LeaderStatName) => string;
    /** What the game search is asked for to find this view's games; null: it cannot be. */
    search: GamesAddress | null;
  },
): RecordViewModel {
  const card = (id: string, title: string, game: GameSummary | null): MemoryCard[] =>
    game === null ? [] : [{ key: id, title, card: gameCardModel(game, sport, true) }];
  const memory = view.memory;
  return {
    key,
    count: view.record.games,
    word: gamesWord(view.record.games),
    facts: facts(view.record, columns, resultLinks(view.record, search)),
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
      sport,
      leadersPrefix,
      leaderListAddress,
      false, // the owner's choice (2026-12-28)
    ),
    memory:
      memory === null
        ? null
        : [
            ...card("win", memoryLabels.biggestWin, memory.biggest_win),
            ...card("loss", memoryLabels.biggestLoss, memory.biggest_loss),
            ...card("first", memoryLabels.first, memory.first),
            ...card("last", memoryLabels.last, memory.last),
          ],
  };
}
